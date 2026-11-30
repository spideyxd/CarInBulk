/** Anonymised buyer card shown in search results. */
import type { PublicListing } from "@/server/services/listings.service";
import { FUEL_LABELS, TIMELINE_LABELS, TRANSMISSION_LABELS } from "@/lib/catalog/options";
import { timeAgo } from "@/lib/format";
import { Badge } from "@/components/ui/primitives";
import { ConnectButton } from "./connect-button";

export function ListingCard({ listing, now }: { listing: PublicListing; now: Date }) {
  const initials = listing.displayName.slice(0, 1).toUpperCase();
  return (
    <li className="flex items-start justify-between gap-4 rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:p-5">
      <div className="flex min-w-0 gap-4">
        <div
          className="flex size-11 shrink-0 items-center justify-center rounded-full bg-indigo-100 font-semibold text-indigo-700"
          aria-hidden
        >
          {initials}
        </div>
        <div className="min-w-0 space-y-1.5">
          <p className="font-semibold text-slate-900">
            {listing.displayName}
            <span className="ml-2 text-sm font-normal text-slate-500">· {listing.area}</span>
          </p>
          <div className="flex flex-wrap gap-1.5">
            <Badge tone="amber">{TIMELINE_LABELS[listing.timeline]}</Badge>
            {listing.isNearby && <Badge tone="emerald">Near you</Badge>}
            {listing.variant && <Badge>{listing.variant}</Badge>}
            {listing.fuel && <Badge>{FUEL_LABELS[listing.fuel]}</Badge>}
            {listing.transmission && <Badge>{TRANSMISSION_LABELS[listing.transmission]}</Badge>}
          </div>
          {listing.note && <p className="line-clamp-2 text-sm text-slate-600">“{listing.note}”</p>}
          <p className="text-xs text-slate-400">Joined {timeAgo(listing.createdAt, now)}</p>
        </div>
      </div>
      <ConnectButton listingId={listing.id} initialStatus={listing.viewerRequestStatus} />
    </li>
  );
}
