/**
 * Typed fetch wrapper for calling our API from client components.
 * Normalises errors into `ApiClientError` (with server `code` and `requestId`)
 * so the UI can show friendly messages and users can quote the request id.
 */

export class ApiClientError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
    readonly requestId?: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "ApiClientError";
  }
}

export async function apiFetch<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method: init.method ?? (init.body ? "POST" : "GET"),
      headers: init.body ? { "Content-Type": "application/json" } : undefined,
      body: init.body ? JSON.stringify(init.body) : undefined,
      credentials: "same-origin",
    });
  } catch {
    throw new ApiClientError("Network error. Check your connection and try again.", 0, "NETWORK_ERROR");
  }

  const requestId = res.headers.get("x-request-id") ?? undefined;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const err = data?.error;
    throw new ApiClientError(
      err?.message ?? "Something went wrong. Please try again.",
      res.status,
      err?.code ?? "UNKNOWN",
      err?.requestId ?? requestId,
      err?.details,
    );
  }
  return data as T;
}

/** Builds a user-facing message that includes the request id for support. */
export function describeError(error: unknown): string {
  if (error instanceof ApiClientError) {
    return error.status >= 500 && error.requestId ? `${error.message} (Ref: ${error.requestId.slice(0, 8)})` : error.message;
  }
  return "Something went wrong. Please try again.";
}
