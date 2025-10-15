import { AppError } from "#errors/AppError.js";

// helper to throw errors cleanly
export const ERR = {
  EMAIL_IN_USE: () =>
    new AppError("EMAIL_IN_USE", 400, "Email already registered."),
  INVALID_CREDENTIALS: () =>
    new AppError("INVALID_CREDENTIALS", 401, "Invalid email or password."),
  INVALID_REFRESH: () =>
    new AppError("INVALID_REFRESH", 401, "Invalid refresh token."),
  INVALID_TOKEN: () =>
    new AppError("INVALID_TOKEN", 400, "Invalid or expired token."),
  UNAUTHORIZED: (message = "Unauthorized.") =>
    new AppError("UNAUTHORIZED", 401, message),
  NOT_FOUND: (what = "Resource") =>
    new AppError("NOT_FOUND", 404, `${what} not found.`),
  VALIDATION: (
    errorDetails?:
      | null
      | Record<string, string>
      | Record<string, Record<string, string>>
  ) => new AppError("VALIDATION_ERROR", 400, "Invalid request.", errorDetails),
  INTERNAL: () => new AppError("INTERNAL_ERROR", 500, "Something went wrong."),
} as const;
