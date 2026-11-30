"use client";

/**
 * Route-level error boundary. Server errors are already logged by
 * instrumentation.ts (onRequestError); the `digest` shown here lets support
 * match what the user saw to the exact server log line.
 */
import { useEffect } from "react";
import { Button } from "@/components/ui/primitives";

export default function ErrorBoundary({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    void fetch("/api/client-log", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ level: "error", message: error.message, stack: error.stack, digest: error.digest, url: location.href }),
      keepalive: true,
    }).catch(() => undefined);
  }, [error]);

  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <h1 className="text-2xl font-bold text-slate-900">Something went wrong</h1>
      <p className="mt-3 text-slate-600">We&apos;ve been notified. Please try again.</p>
      {error.digest && <p className="mt-2 font-mono text-xs text-slate-400">Error ref: {error.digest}</p>}
      <Button className="mt-8" onClick={reset}>
        Try again
      </Button>
    </div>
  );
}
