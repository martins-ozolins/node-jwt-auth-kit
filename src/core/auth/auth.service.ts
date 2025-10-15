// utils
import * as Crypto from "#utils/crypto.js";
import * as EmailService from "#utils/email.js";

// repos/services
import { UserRepo } from "#core/modules/users/user.repo.js";
import { AccountRepo } from "#r/core/auth/account.repo.js";
import * as Tokens from "#core/auth/token.service.js";
import * as ActionTokens from "#core/auth/action-token.service.js";
import { ERR } from "#core/errors/error.service.js";
import * as JWT from "#utils/jwt.js";

export const AuthService = {
  /**
   * Handles user registration and linking of credentials accounts.
   * - Creates a new user if none exists.
   * - Links credentials to existing OAuth users (unverified).
   * - Sends email verification.
   */
  async signUp(email: string, password: string) {
    const existingUser = await UserRepo.findByEmail(email);

    // handles credentials sign-up if user has previosuly registered with OAuth
    if (existingUser) {
      // verify that user has not registered with credentials before
      const credentialsAccount = await AccountRepo.findCredentialsAccount(
        existingUser.id
      );
      if (credentialsAccount) {
        throw ERR.EMAIL_IN_USE();
      }

      // create new password hash
      const passwordHash = await Crypto.hashPassword(password);

      // create credentials account (unverified) + bump tokenVersion
      await AccountRepo.createCredentialsLink(
        existingUser.id,
        passwordHash,
        false
      );

      // bump token version to require sign-in for all users
      await UserRepo.bumpTokenVersion(existingUser.id);

      // create verification token
      const token = await ActionTokens.createActionToken(
        "EMAIL_VERIFICATION",
        existingUser.id,
        24 * 60 * 60 * 1000
      );
      // send email with raw token
      await EmailService.sendVerifyEmail({ to: existingUser.email, token });

      // early return
      return {
        status: true,
        statusCode: 200,
        message:
          "Credentials linked to your existing account. Please verify your email before signing in with password.",
      };
    }

    // handle completely new user registration

    // create user + credentials account
    const passwordHash = await Crypto.hashPassword(password);
    const user = await UserRepo.createUser(email);
    await AccountRepo.createCredentialsLink(user.id, passwordHash, false);

    // create verification token and save into database
    const token = await ActionTokens.createActionToken(
      "EMAIL_VERIFICATION",
      user.id,
      24 * 60 * 60 * 1000
    );
    // send email with raw token
    await EmailService.sendVerifyEmail({ to: user.email, token });

    return {
      status: true,
      statusCode: 201,
      message: "Account created. Check your email to verify before signing in.",
    };
  },

  /**
   * Handles user sign-in using credentials account (email + password).
   * - Must have credentials account
   * - credentials.emailVerified must be true
   * - password must match Account.passwordHash
   */
  async signIn(email: string, password: string) {
    // check if user has account with credentials
    const credentialsAccount = await AccountRepo.findCredentialsByEmail(email);

    // validation
    if (!credentialsAccount) throw ERR.INVALID_CREDENTIALS();
    if (!credentialsAccount.emailVerified)
      throw ERR.UNAUTHORIZED("Email not verified.");
    if (!credentialsAccount.passwordHash) throw ERR.INVALID_CREDENTIALS();

    const ok = await Crypto.verifyPassword(
      password,
      credentialsAccount.passwordHash
    );
    if (!ok) throw ERR.INVALID_CREDENTIALS();

    const { accessToken, refreshToken } = await Tokens.signTokensForUser(
      credentialsAccount.user.id,
      credentialsAccount.user.tokenVersion
    );

    return {
      status: true,
      statusCode: 200,
      data: {
        accessToken,
        refreshToken,
        user: {
          id: credentialsAccount.user.id,
          email: credentialsAccount.user.email,
        },
      },
    };
  },

  /**
   * Verifies and rotates refresh tokens to issue new access and refresh pairs.
   */
  async refresh(rt: string) {
    // verify & parse (throws on invalid/expired)
    const payload = await JWT.verifyRefreshToken(rt);

    // rotate refresh token (no token version increase)
    const { accessToken, refreshToken } = await Tokens.rotateTokens(payload);

    return { accessToken, refreshToken };
  },

  /**
   * Revokes the current session based on the provided refresh token.
   * - Verifies the refresh token.
   * - Revokes the matching refresh session in the database.
   * - Safe to call even if the token is invalid or expired.
   */
  async logout(rt: string) {
    try {
      const { user_id, session_id } = await JWT.verifyRefreshToken(rt);
      await Tokens.revokeSession(user_id, session_id);
    } catch {
      // ignore invalid or expired tokens (no sensitive info leaked)
    }
  },

  /**
   * Revokes all active sessions for a user and bumps token version.
   * - Verifies user identity via access or refresh token.
   * - Invalidates all refresh tokens belonging to that user.
   * - Forces global logout across all devices.
   */
  async logoutAll(authHeader?: string | null, rt?: string | null) {
    let userId: string | null = null;

    // try to authenticate from access token
    if (authHeader?.startsWith("Bearer ")) {
      const payload = await JWT.verifyAccessToken(authHeader.slice(7));
      userId = payload.user_id;
    }

    // try to authenticate from refresh token if no access token
    if (!userId && rt) {
      const payload = await JWT.verifyRefreshToken(rt);
      userId = payload.user_id;
    }

    if (!userId) {
      throw ERR.UNAUTHORIZED();
    }

    // invalidate all refresh tokens & bump token version
    await Promise.all([
      UserRepo.bumpTokenVersion(userId),
      Tokens.revokeAllSessions(userId),
    ]);

    return userId;
  },

  /**
   * Verifies a user's email using a verification token.
   * - Validates and consumes the verification action token.
   * - Marks the linked credentials account as verified.
   * - Bumps the user's token version for security.
   */
  async verifyEmail(token: string) {
    const row = await ActionTokens.findActionToken("EMAIL_VERIFICATION", token);
    if (!row) throw ERR.INVALID_TOKEN();

    // mark the token as used
    await ActionTokens.markUsed(row.id);

    // find credentials account for the user
    const credentialsAccount = await AccountRepo.findCredentialsAccount(
      row.userId
    );
    if (!credentialsAccount) throw ERR.INVALID_TOKEN();

    // mark the credentials account as verified
    await AccountRepo.updateAccount(credentialsAccount.id, {
      emailVerified: true,
    });

    // bump token version for security
    await UserRepo.bumpTokenVersion(row.userId);

    return {
      status: true,
      statusCode: 200,
      message: "Email verified. Please sign in.",
    };
  },

  /**
   * Resends a verification email for a credentials account.
   * - If no credentials account exists, returns a timing-safe success response.
   * - If already verified, throws an error.
   * - Otherwise, creates a new EMAIL_VERIFICATION token and sends a verification email.
   */
  async resendVerification(email: string) {
    const credentialsAccount = await AccountRepo.findCredentialsByEmail(email);

    // If no credentials account, return silently (avoid email enumeration)
    if (!credentialsAccount) {
      return {
        status: true,
        statusCode: 200,
        message: "If that account exists, a verification email has been sent.",
      };
    }

    // If already verified, throw explicit error
    if (credentialsAccount.emailVerified) {
      throw ERR.UNAUTHORIZED("Already verified");
    }

    // Create and send a new verification token
    const rawToken = await ActionTokens.createActionToken(
      "EMAIL_VERIFICATION",
      credentialsAccount.user.id,
      24 * 60 * 60 * 1000
    );

    await EmailService.sendVerifyEmail({
      to: credentialsAccount.user.email,
      token: rawToken,
    });

    return {
      status: true,
      statusCode: 200,
      message: "If that account exists, a verification email has been sent.",
    };
  },

  /**
   * Sends a password-reset email if a credentials account exists for the email.
   * Always returns a generic message to avoid email enumeration.
   */
  async passwordResetRequest(email: string) {
    const acc = await AccountRepo.findCredentialsByEmail(email);

    if (acc) {
      const raw = await ActionTokens.createActionToken(
        "PASSWORD_RESET",
        acc.user.id,
        15 * 60 * 1000
      );
      await EmailService.sendPasswordResetEmail({
        to: acc.user.email,
        token: raw,
      });
    }

    return {
      status: true,
      statusCode: 200,
      message: "If that email exists, we sent a reset link.",
    };
  },

  /**
   * Verifies a PASSWORD_RESET token and issues a short-lived PASSWORD_RESET_CONFIRM token.
   * Marks the original reset token as used.
   */
  async passwordResetVerify(token: string) {
    const row = await ActionTokens.findActionToken("PASSWORD_RESET", token);
    if (!row) throw ERR.INVALID_TOKEN();

    // issue a short-lived confirm token
    const confirmRaw = await ActionTokens.createActionToken(
      "PASSWORD_RESET_CONFIRM",
      row.userId,
      10 * 60 * 1000
    );

    // mark the original reset token as used
    await ActionTokens.markUsed(row.id);

    return {
      status: true,
      statusCode: 200,
      data: { token: confirmRaw },
    };
  },

  /**
   * Confirms password reset using a PASSWORD_RESET_CONFIRM token.
   * - Validates token
   * - Updates passwordHash on credentials account
   * - Marks token as used
   * - Revokes all refresh tokens (global logout)
   */
  async passwordResetConfirm(token: string, newPassword: string) {
    const row = await ActionTokens.findActionToken(
      "PASSWORD_RESET_CONFIRM",
      token
    );
    if (!row) throw ERR.INVALID_TOKEN();

    // Hash new password
    const newHash = await Crypto.hashPassword(newPassword);

    // Find credentials account
    const credentialsAccount = await AccountRepo.findCredentialsAccount(
      row.userId
    );
    if (!credentialsAccount) throw ERR.INVALID_TOKEN();

    // Update passwordHash
    await AccountRepo.updateAccount(credentialsAccount.id, {
      passwordHash: newHash,
    });

    // Mark reset token as used
    await ActionTokens.markUsed(row.id);

    // Revoke all refresh tokens + bump version
    await UserRepo.bumpTokenVersion(row.userId);
    await Tokens.revokeAllSessions(row.userId);

    return {
      status: true,
      statusCode: 200,
      message: "Password updated successfully. Please sign in.",
    };
  },
};
