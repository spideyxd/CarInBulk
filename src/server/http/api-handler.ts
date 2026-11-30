/**
 * Route-handler wrapper: the single entry point for every API endpoint.
 *
 * Responsibilities (so individual handlers stay tiny and focused):
 *  1. Request correlation — reads/creates `x-request-id`, binds it to the async
 *     context, and echoes it back in the response header + error bodies.
 *  2. Access logging — one structured line per request with status + duration.
 *  3. Tracing — wraps the handler in an OpenTelemetry span.
 *  4. CSRF defence — mutating requests must come from our own origin.
 *  5. Error mapping — ZodError -> 400, AppError -> its status, unknown -> 500.
 */
import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { ZodError } from "zod";
import { AppError, type ApiErrorBody, Errors, isAppError } from "@/server/errors";
import { runWithContext } from "@/server/observability/context";
import { getLogger } from "@/server/observability/logger";
import { withSpan } from "@/server/observability/tracing";

const log = getLogger("http");

export const REQUEST_ID_HEADER = "x-request-id";

export interface HandlerArgs<P> {
  req: NextRequest;
  params: P;
  requestId: string;
}

type Handler<P> = (args: HandlerArgs<P>) => Promise<Response>;

/** Builds a JSON success response. */
export function ok<T>(data: T, init?: ResponseInit): NextResponse {
  return NextResponse.json(data, init);
}

/** Parses and validates a JSON body with a zod schema (throws VALIDATION_ERROR). */
export async function parseJson<T>(req: NextRequest, schema: { parse: (v: unknown) => T }): Promise<T> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    throw Errors.badRequest("Request body must be valid JSON");
  }
  return schema.parse(body);
}

/** Best-effort client IP (first hop of x-forwarded-for when behind a proxy/CDN). */
export function clientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return req.headers.get("x-real-ip") ?? "unknown";
}

/** Rejects cross-site mutating requests (defence in depth on top of SameSite cookies). */
function assertSameOrigin(req: NextRequest) {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return;
  const origin = req.headers.get("origin");
  if (!origin) return; // non-browser clients (curl, server-to-server) send no Origin
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    throw Errors.forbidden("Invalid origin");
  }
  if (host && originHost !== host) throw Errors.forbidden("Cross-site request blocked");
}

/** Converts any thrown value into a consistent JSON error response. */
function toErrorResponse(error: unknown, requestId: string): NextResponse<ApiErrorBody> {
  if (error instanceof ZodError) {
    const details = error.issues.map((i) => ({ path: i.path.join("."), message: i.message }));
    return NextResponse.json(
      { error: { code: "VALIDATION_ERROR", message: details[0]?.message ?? "Invalid input", details, requestId } },
      { status: 400 },
    );
  }
  const appError: AppError = isAppError(error)
    ? error
    : new AppError("INTERNAL_ERROR", "Something went wrong. Please try again.");
  return NextResponse.json(
    { error: { code: appError.code, message: appError.message, details: appError.details, requestId } },
    { status: appError.status },
  );
}

/**
 * Wraps a route handler with logging, tracing, CSRF checks and error mapping.
 * @param route stable route name used in logs/spans, e.g. "POST /api/listings"
 */
export function apiHandler<P extends Record<string, string> = Record<string, never>>(
  route: string,
  handler: Handler<P>,
) {
  return async (req: NextRequest, ctx: { params: Promise<P> }): Promise<Response> => {
    const requestId = req.headers.get(REQUEST_ID_HEADER) ?? crypto.randomUUID();
    const started = performance.now();

    return runWithContext({ requestId, method: req.method, route }, async () => {
      let response: Response;
      try {
        assertSameOrigin(req);
        const params = ((await ctx?.params) ?? {}) as P;
        response = await withSpan(route, { "http.method": req.method, "http.route": route }, () =>
          handler({ req, params, requestId }),
        );
      } catch (error) {
        // Field is "errorCode" (not "code") because "code" is redacted as a potential OTP.
        if (error instanceof ZodError) {
          log.info({ errorCode: "VALIDATION_ERROR", fields: error.issues.map((i) => i.path.join(".")) }, "request rejected");
        } else if (isAppError(error)) {
          log.info({ errorCode: error.code, reason: error.message }, "request rejected");
        } else {
          log.error({ err: error }, "unhandled error in route handler");
        }
        response = toErrorResponse(error, requestId);
      }

      response.headers.set(REQUEST_ID_HEADER, requestId);
      log.info(
        { status: response.status, durationMs: Math.round(performance.now() - started) },
        `${req.method} ${route} ${response.status}`,
      );
      return response;
    });
  };
}
