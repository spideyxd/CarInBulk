"use client";

/**
 * "Connect" CTA on a listing card.
 * - Not logged in  -> redirects to /login and comes back here afterwards.
 * - Already sent   -> shows the current status instead of the button.
 */
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ApiClientError, apiFetch, describeError } from "@/lib/api-client";
import type { ConnectStatus } from "@/lib/catalog/options";
import { Badge, Button } from "@/components/ui/primitives";

export function ConnectButton({ listingId, initialStatus }: { listingId: string; initialStatus: ConnectStatus | null }) {
  const router = useRouter();
  const [status, setStatus] = useState<ConnectStatus | null>(initialStatus);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (status === "accepted") return <Badge tone="emerald">Connected · see dashboard</Badge>;
  if (status === "pending") return <Badge tone="indigo">Request sent</Badge>;
  if (status === "declined") return <Badge>Not available</Badge>;

  async function connect() {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ request: { status: ConnectStatus } }>("/api/connect", { body: { listingId } });
      setStatus(res.request.status);
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        router.push(`/login?next=${encodeURIComponent(location.pathname + location.search)}`);
        return;
      }
      setError(describeError(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <Button onClick={connect} loading={loading} className="px-3 py-2">
        Connect
      </Button>
      {error && (
        <p className="max-w-56 text-right text-xs text-red-600" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
