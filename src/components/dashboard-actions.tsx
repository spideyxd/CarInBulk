"use client";

/**
 * Small interactive controls used on the dashboard. Each performs one API
 * mutation and then refreshes server components to show fresh data.
 */
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { apiFetch, describeError } from "@/lib/api-client";
import type { ListingStatus } from "@/lib/catalog/options";
import { Button } from "@/components/ui/primitives";

/** Hook: run a mutation, refresh the page, surface errors. */
function useMutation() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(fn: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
      startTransition(() => router.refresh());
    } catch (err) {
      setError(describeError(err));
    } finally {
      setBusy(false);
    }
  }
  return { run, loading: busy || pending, error };
}

/** Accept/decline (incoming) or cancel (outgoing) a connect request. */
export function RequestActions({ requestId, mode }: { requestId: string; mode: "incoming" | "outgoing" }) {
  const { run, loading, error } = useMutation();
  const respond = (action: "accept" | "decline" | "cancel") =>
    run(() => apiFetch(`/api/connect/${requestId}`, { method: "PATCH", body: { action } }));

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex gap-2">
        {mode === "incoming" ? (
          <>
            <Button variant="secondary" className="px-3 py-1.5" disabled={loading} onClick={() => respond("decline")}>
              Decline
            </Button>
            <Button className="px-3 py-1.5" loading={loading} onClick={() => respond("accept")}>
              Accept
            </Button>
          </>
        ) : (
          <Button variant="ghost" className="px-3 py-1.5" loading={loading} onClick={() => respond("cancel")}>
            Cancel
          </Button>
        )}
      </div>
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}

/** Pause / reactivate / mark purchased for one of my listings. */
export function ListingStatusActions({ listingId, status }: { listingId: string; status: ListingStatus }) {
  const { run, loading, error } = useMutation();
  const update = (next: ListingStatus) =>
    run(() => apiFetch(`/api/listings/${listingId}`, { method: "PATCH", body: { status: next } }));

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex flex-wrap justify-end gap-2">
        {status === "active" && (
          <Button variant="secondary" className="px-3 py-1.5" disabled={loading} onClick={() => update("paused")}>
            Pause
          </Button>
        )}
        {status === "paused" && (
          <Button variant="secondary" className="px-3 py-1.5" disabled={loading} onClick={() => update("active")}>
            Reactivate
          </Button>
        )}
        {status !== "purchased" && (
          <Button variant="ghost" className="px-3 py-1.5" disabled={loading} onClick={() => update("purchased")}>
            I bought it 🎉
          </Button>
        )}
      </div>
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}

/** Marks all notifications as read. */
export function MarkAllReadButton() {
  const { run, loading } = useMutation();
  return (
    <button
      type="button"
      className="text-sm text-indigo-600 hover:underline disabled:text-slate-400"
      disabled={loading}
      onClick={() => run(() => apiFetch("/api/notifications/read", { body: {} }))}
    >
      Mark all read
    </button>
  );
}

/** Logs out and returns to the home page. */
export function LogoutButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  return (
    <button
      type="button"
      className="rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
      disabled={loading}
      onClick={async () => {
        setLoading(true);
        await apiFetch("/api/auth/logout", { body: {} }).catch(() => undefined);
        router.replace("/");
        router.refresh();
      }}
    >
      Log out
    </button>
  );
}
