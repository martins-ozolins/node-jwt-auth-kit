export type ErrorCode =
  | "EMAIL_IN_USE"
  | "INVALID_CREDENTIALS"
  | "INVALID_REFRESH"
  | "INVALID_TOKEN"
  | "UNAUTHORIZED"
  | "NOT_FOUND"
  | "VALIDATION_ERROR"
  | "INTERNAL_ERROR";

export class AppError extends Error {
  constructor(
    public code: string,
    public status = 400,
    message?: string,
    public details?:
      | Record<string, string>
      | Record<string, Record<string, string>>
      | null
  ) {
    super(message ?? code);
  }
}
