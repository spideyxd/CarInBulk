/**
 * Browser instrumentation: runs before the app becomes interactive.
 * Forwards uncaught errors and unhandled promise rejections to /api/client-log
 * so frontend failures appear in server logs alongside backend errors.
 */
function report(message: string, stack?: string) {
  try {
    const body = JSON.stringify({ level: "error", message: message.slice(0, 2000), stack: stack?.slice(0, 8000), url: location.href });
    // sendBeacon survives page unloads; fall back to fetch with keepalive.
    if (!navigator.sendBeacon?.("/api/client-log", new Blob([body], { type: "application/json" }))) {
      void fetch("/api/client-log", { method: "POST", body, keepalive: true, headers: { "Content-Type": "application/json" } });
    }
  } catch {
    // Never let error reporting itself throw.
  }
}

window.addEventListener("error", (event) => report(event.message, event.error?.stack));
window.addEventListener("unhandledrejection", (event) => {
  const reason = event.reason;
  report(reason instanceof Error ? reason.message : String(reason), reason instanceof Error ? reason.stack : undefined);
});
