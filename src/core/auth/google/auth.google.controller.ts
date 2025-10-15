import { Request, Response } from "express";
import asyncHandler from "#r/middleware/asyncHandler.js";
import * as Cookies from "#utils/cookies.js";
import * as Tokens from "#core/auth/token.service.js";
import { ERR } from "#core/errors/error.service.js";
import { TokenPayload } from "google-auth-library";
import googleClient from "#config/google.js";
import { googleVerifySchema } from "../auth.schemas.js";
import zodErrorParser from "#r/utils/zodErrorParser.js";

// repos
import { UserRepo } from "#core/modules/users/user.repo.js";
import { AccountRepo } from "#r/core/auth/account.repo.js";

/** Verify Google ID token using the official Google client. */
async function verifyGoogleIdToken(idToken: string): Promise<TokenPayload> {
  const ticket = await googleClient.verifyIdToken({
    idToken,
    audience: process.env.GOOGLE_CLIENT_ID,
  });
  const payload = ticket.getPayload();
  if (!payload) throw ERR.UNAUTHORIZED("Invalid Google token.");
  return payload;
}

/**
 * Finds, links, or creates a user based on a Google token payload.
 * - If account already linked → return user
 * - If user with same email exists → link Google account
 * - Else → create new user + Google account
 */
async function linkOrCreateUserFromGoogle(payload: TokenPayload) {
  const { sub, email, email_verified, name, picture } = payload;

  if (!email || !email_verified) {
    throw ERR.UNAUTHORIZED("Google email is not verified.");
  }

  // 1) Already linked by provider?
  const existingAccount = await AccountRepo.findByProvider("google", sub!);
  if (existingAccount) {
    const existingUser = await UserRepo.findById(existingAccount.userId);
    if (!existingUser)
      throw ERR.UNAUTHORIZED("User not found for linked account.");
    return existingUser;
  }

  // 2) Existing user by email? Link Google.
  const existingUser = await UserRepo.findByEmail(email);
  if (existingUser) {
    await AccountRepo.createOAuthLink(
      existingUser.id,
      "google",
      sub!,
      {
        email,
        email_verified,
        name,
        picture,
        sub,
      },
      true
    );

    // Optionally enrich profile if empty
    await UserRepo.updateUser(existingUser.id, {
      name: existingUser.name ?? name ?? undefined,
      image: existingUser.image ?? picture ?? undefined,
    });

    return existingUser;
  }

  // 3) New user + Google account
  const newUser = await UserRepo.createUser(email);

  await AccountRepo.createOAuthLink(
    newUser.id,
    "google",
    sub!,
    {
      email,
      email_verified,
      name,
      picture,
      sub,
    },
    true
  );

  // Optionally store profile basics on User
  await UserRepo.updateUser(newUser.id, {
    name: name ?? null,
    image: picture ?? null,
  });

  return newUser;
}

/** POST /auth/google/verify */
export const googleVerify = asyncHandler(
  async (req: Request, res: Response) => {
    const parsed = googleVerifySchema.safeParse(req.body);
    if (!parsed.success) throw ERR.VALIDATION(zodErrorParser(parsed.error));

    const { credential } = parsed.data;

    const payload = await verifyGoogleIdToken(credential);
    const user = await linkOrCreateUserFromGoogle(payload);

    const { accessToken, refreshToken } = await Tokens.signTokensForUser(
      user.id,
      user.tokenVersion
    );

    Cookies.setRefreshCookie(res, refreshToken);

    res.json({
      status: true,
      data: {
        accessToken,
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          image: user.image,
        },
      },
    });
  }
);
