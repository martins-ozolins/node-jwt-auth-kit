import type { Request, Response, NextFunction } from "express";
import { ZodError } from "zod";
import { AppError } from "#errors/AppError.js";

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
) {
  const isDev = process.env.NODE_ENV !== "production";

  if (err instanceof AppError) {
    const body: Record<string, unknown> = {
      status: false,
      code: err.code,
      message: err.message,
    };

    if (err.details) body.errors = err.details;

    return res.status(err.status).json(body);
  }

  // 2) Zod validation → normalize
  if (err instanceof ZodError) {
    // logger?.warn({ err, requestId }, "ZodError");
    return res.status(400).json({
      error: {
        status: false,
        code: "VALIDATION_ERROR",
        message: "Invalid request",
      },
    });
  }

  // 5) Fallback
  // logger?.error({ err, requestId }, "Unhandled error");
  return res.status(500).json({
    error: {
      status: false,
      code: "INTERNAL_ERROR",
      message: isDev
        ? ((err as Error)?.message ?? "Internal error")
        : "Internal server error",
    },
  });
}
