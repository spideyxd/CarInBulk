/**
 * Per-request context propagated with AsyncLocalStorage.
 *
 * Anything executed while handling a request (services, DB calls, loggers) can
 * read the current requestId/userId without threading it through every
 * function signature. The logger automatically stamps these onto every line,
 * which is what makes a single user's journey traceable across log entries.
 */
import { AsyncLocalStorage } from "node:async_hooks";

export interface RequestContext {
  /** Correlation ID: taken from the `x-request-id` header (set by proxy.ts) or generated. */
  requestId: string;
  /** Authenticated user, once known. Mutable so auth can enrich it mid-request. */
  userId?: string;
  /** HTTP method + route for log readability. */
  method?: string;
  route?: string;
}

const storage = new AsyncLocalStorage<RequestContext>();

/** Runs `fn` with the given context bound to all async work it spawns. */
export function runWithContext<T>(ctx: RequestContext, fn: () => T): T {
  return storage.run(ctx, fn);
}

/** Returns the active request context, if any. */
export function getContext(): RequestContext | undefined {
  return storage.getStore();
}

/** Attaches the authenticated user to the current context (no-op outside a request). */
export function setContextUser(userId: string): void {
  const ctx = storage.getStore();
  if (ctx) ctx.userId = userId;
}
