/**
 * Typed application errors.
 *
 * Services throw `AppError` for expected failures (validation, auth, not found,
 * rate limit...). The API handler maps them to HTTP responses with a stable
 * machine-readable `code`. Anything that is NOT an AppError is treated as an
 * unexpected bug: logged at error level with stack and returned as a generic 500
 * (internal details are never leaked to clients).
 */

export type ErrorCode =
  | "VALIDATION_ERROR"
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "RATE_LIMITED"
  | "PAYMENT_REQUIRED"
  | "BAD_REQUEST"
  | "INTERNAL_ERROR";

const STATUS_BY_CODE: Record<ErrorCode, number> = {
  VALIDATION_ERROR: 400,
  BAD_REQUEST: 400,
  UNAUTHENTICATED: 401,
  PAYMENT_REQUIRED: 402,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  RATE_LIMITED: 429,
  INTERNAL_ERROR: 500,
};

export class AppError extends Error {
  readonly code: ErrorCode;
  readonly status: number;
  /** Extra data safe to return to the client (e.g. field errors). */
  readonly details?: unknown;

  constructor(code: ErrorCode, message: string, details?: unknown) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.status = STATUS_BY_CODE[code];
    this.details = details;
  }
}

/** Convenience factories keep call sites short and consistent. */
export const Errors = {
  validation: (message: string, details?: unknown) => new AppError("VALIDATION_ERROR", message, details),
  unauthenticated: (message = "Please log in to continue") => new AppError("UNAUTHENTICATED", message),
  forbidden: (message = "You are not allowed to do that") => new AppError("FORBIDDEN", message),
  notFound: (what = "Resource") => new AppError("NOT_FOUND", `${what} not found`),
  conflict: (message: string) => new AppError("CONFLICT", message),
  rateLimited: (message = "Too many requests. Please try again later.") => new AppError("RATE_LIMITED", message),
  paymentRequired: (message: string) => new AppError("PAYMENT_REQUIRED", message),
  badRequest: (message: string) => new AppError("BAD_REQUEST", message),
};

export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}

/** Shape of every error response body returned by the API. */
export interface ApiErrorBody {
  error: { code: ErrorCode; message: string; details?: unknown; requestId: string };
}
