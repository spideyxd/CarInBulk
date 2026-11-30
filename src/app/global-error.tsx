"use client";

/** Last-resort boundary for errors thrown in the root layout itself. */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en-IN">
      <body style={{ fontFamily: "system-ui, sans-serif", textAlign: "center", padding: "6rem 1rem" }}>
        <h1>Something went wrong</h1>
        {error.digest && <p style={{ fontFamily: "monospace", color: "#94a3b8" }}>Error ref: {error.digest}</p>}
        <button onClick={reset} style={{ marginTop: 24, padding: "10px 16px" }}>
          Try again
        </button>
      </body>
    </html>
  );
}
