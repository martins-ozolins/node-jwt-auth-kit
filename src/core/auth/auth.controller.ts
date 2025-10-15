import { Request, Response } from "express";

// utils
import * as Cookies from "#utils/cookies.js";
import zodErrorParser from "#utils/zodErrorParser.js";

// services
import * as AuthSchemas from "#core/auth/auth.schemas.js";
import { ERR } from "#core/errors/error.service.js";
import asyncHandler from "#r/middleware/asyncHandler.js";
import { AuthService } from "#core/auth/auth.service.js";

export interface ControllerResponse {
  status: boolean;
  message?: string;
  code?: string;
  data?: Record<string, unknown> | unknown[];
  errors?: Record<string, string | Record<string, string>>;
}

// POST /auth/sign-up
export const signUp = asyncHandler(async (req: Request, res: Response) => {
  const parsed = AuthSchemas.signUpSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    throw ERR.VALIDATION(zodErrorParser(parsed.error));
  }
  const { email, password } = parsed.data;

  const result = await AuthService.signUp(email, password);

  res.status(result.statusCode).json({
    status: result.status,
    message: result.message,
  } satisfies ControllerResponse);
});

// POST /auth/sign-in
export const signIn = asyncHandler(async (req: Request, res: Response) => {
  const parsed = AuthSchemas.signInSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    throw ERR.VALIDATION(zodErrorParser(parsed.error));
  }
  const { email, password } = parsed.data;

  const result = await AuthService.signIn(email, password);

  Cookies.setRefreshCookie(res, result.data.refreshToken);

  res.status(result.statusCode).json({
    status: result.status,
    data: {
      accessToken: result.data.accessToken,
      user: result.data.user,
    },
  } satisfies ControllerResponse);
});

// POST /auth/refresh
export const refresh = asyncHandler(async (req: Request, res: Response) => {
  const rt = Cookies.getRefreshCookie(req);
  if (!rt) throw ERR.INVALID_REFRESH();

  // refresh tokens (verify + rotate handled in service)
  const { accessToken, refreshToken } = await AuthService.refresh(rt);

  // set new refresh token as a cookie
  Cookies.setRefreshCookie(res, refreshToken);

  res.json({
    status: true,
    data: { accessToken },
  } satisfies ControllerResponse);
});

// POST /auth/logout (this device)
export const logout = asyncHandler(async (req: Request, res: Response) => {
  const rt = Cookies.getRefreshCookie(req);
  if (rt) {
    // revoke the current session
    await AuthService.logout(rt);
  }

  // clear refresh token cookie
  Cookies.clearRefreshCookie(res);

  res.json({
    status: true,
    message: "Logged out.",
  } satisfies ControllerResponse);
});

// POST /auth/logout-all (global)
export const logoutAll = asyncHandler(async (req: Request, res: Response) => {
  const rt = Cookies.getRefreshCookie(req);
  const authHeader = req.headers.authorization;

  // ensure at least one token is present
  if (!authHeader && !rt) {
    throw ERR.UNAUTHORIZED();
  }

  // revoke all user sessions
  await AuthService.logoutAll(authHeader, rt);

  // clear refresh cookie
  Cookies.clearRefreshCookie(res);

  res.json({
    status: true,
    message: "Successfully logged out of all devices.",
  } satisfies ControllerResponse);
});

// POST /auth/verify-email
export const verifyEmail = asyncHandler(async (req: Request, res: Response) => {
  const parsed = AuthSchemas.tokenParamSchema.safeParse({
    token: req.query?.token ?? {},
  });
  if (!parsed.success) {
    throw ERR.VALIDATION(zodErrorParser(parsed.error));
  }

  const { token } = parsed.data;
  const result = await AuthService.verifyEmail(token);

  res.status(result.statusCode).json({
    status: result.status,
    message: result.message,
  } satisfies ControllerResponse);
});

// POST /auth/resend-verification
export const resendVerification = asyncHandler(
  async (req: Request, res: Response) => {
    const parsed = AuthSchemas.emailSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      throw ERR.VALIDATION(zodErrorParser(parsed.error));
    }

    const { email } = parsed.data;
    const result = await AuthService.resendVerification(email);

    res.status(result.statusCode).json({
      status: result.status,
      message: result.message,
    } satisfies ControllerResponse);
  }
);

// POST /auth/password-reset/request
export const passwordResetRequest = asyncHandler(
  async (req: Request, res: Response) => {
    const parsed = AuthSchemas.emailSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      throw ERR.VALIDATION(zodErrorParser(parsed.error));
    }
    const { email } = parsed.data;

    const result = await AuthService.passwordResetRequest(email);

    return res.status(result.statusCode).json({
      status: result.status,
      message: result.message,
    } satisfies ControllerResponse);
  }
);

// POST /auth/password-reset/verify
export const passwordResetVerify = asyncHandler(
  async (req: Request, res: Response) => {
    const parsed = AuthSchemas.tokenParamSchema.safeParse({
      token: req.query?.token ?? {},
    });
    if (!parsed.success) {
      throw ERR.VALIDATION(zodErrorParser(parsed.error));
    }

    const result = await AuthService.passwordResetVerify(parsed.data.token);

    res.status(result.statusCode).json({
      status: result.status,
      data: result.data,
    } satisfies ControllerResponse);
  }
);

// POST /auth/password-reset/confirm
export const passwordResetConfirm = asyncHandler(
  async (req: Request, res: Response) => {
    const parsed = AuthSchemas.passwordResetConfirmSchema.safeParse(
      req.body ?? {}
    );
    if (!parsed.success) {
      throw ERR.VALIDATION(zodErrorParser(parsed.error));
    }

    const { token, newPassword } = parsed.data;

    const result = await AuthService.passwordResetConfirm(token, newPassword);

    Cookies.clearRefreshCookie(res);

    res.status(result.statusCode).json({
      status: result.status,
      message: result.message,
    } satisfies ControllerResponse);
  }
);
