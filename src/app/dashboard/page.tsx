/**
 * /dashboard — everything a logged-in buyer manages:
 *  - Connections (accepted; phone + WhatsApp revealed)
 *  - Incoming requests (accept/decline)
 *  - Sent requests (pending/declined; cancel)
 *  - My listings (pause / reactivate / purchased)
 *  - Notifications
 */
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { getCurrentUser } from "@/server/auth/session";
import { listConnections, listIncomingRequests, listOutgoingRequests } from "@/server/services/connect.service";
import { listMyListings } from "@/server/services/listings.service";
import { listNotifications } from "@/server/services/notifications.service";
import { carLabel } from "@/lib/catalog/cars";
import { getCity } from "@/lib/catalog/cities";
import { TIMELINE_LABELS } from "@/lib/catalog/options";
import { timeAgo, whatsappLink } from "@/lib/format";
import { ListingStatusActions, MarkAllReadButton, RequestActions } from "@/components/dashboard-actions";
import { Badge, buttonClasses, Skeleton } from "@/components/ui/primitives";

export const metadata: Metadata = {
  title: "Dashboard",
  robots: { index: false, follow: false },
};

function Section({ id, title, count, action, children }: { id: string; title: string; count?: number; action?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-heading`} className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200 sm:p-6">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 id={`${id}-heading`} className="text-lg font-semibold text-slate-900">
          {title}
          {count !== undefined && <span className="ml-2 text-sm font-normal text-slate-500">({count})</span>}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-lg bg-slate-50 px-4 py-6 text-center text-sm text-slate-500">{children}</p>;
}

const STATUS_TONE = { pending: "indigo", declined: "slate", cancelled: "slate", accepted: "emerald" } as const;

async function DashboardContent() {
  await connection();
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/dashboard");

  const [connections, incoming, outgoing, listings, notifications] = await Promise.all([
    listConnections(user.id),
    listIncomingRequests(user.id),
    listOutgoingRequests(user.id),
    listMyListings(user.id),
    listNotifications(user.id, 15),
  ]);
  const now = new Date();
  const unread = notifications.filter((n) => !n.readAt).length;

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="space-y-6 lg:col-span-2">
        <Section id="connections" title="Your connections" count={connections.length}>
          {connections.length === 0 ? (
            <Empty>When someone accepts your request (or you accept theirs), their contact details appear here.</Empty>
          ) : (
            <ul className="divide-y divide-slate-100">
              {connections.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <p className="font-medium text-slate-900">{c.name}</p>
                    <p className="text-sm text-slate-500">
                      {c.car} · {c.area}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <a href={`tel:${c.phone}`} className={buttonClasses("secondary", "px-3 py-1.5")}>
                      {c.phone}
                    </a>
                    <a
                      href={whatsappLink(c.phone, `Hi ${c.name}, I found you on CarInBulk. Shall we approach the dealer together for the ${c.car}?`)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={buttonClasses("primary", "bg-emerald-600 px-3 py-1.5 hover:bg-emerald-700")}
                    >
                      WhatsApp
                    </a>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section id="requests" title="Requests for you" count={incoming.length}>
          {incoming.length === 0 ? (
            <Empty>No pending requests.</Empty>
          ) : (
            <ul className="divide-y divide-slate-100">
              {incoming.map((r) => (
                <li key={r.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
                  <div>
                    <p className="font-medium text-slate-900">{r.fromDisplayName}</p>
                    <p className="text-sm text-slate-500">
                      About your {carLabel(r.brand, r.model)} · {timeAgo(r.createdAt, now)}
                    </p>
                    {r.message && <p className="mt-1 text-sm text-slate-700">“{r.message}”</p>}
                  </div>
                  <RequestActions requestId={r.id} mode="incoming" />
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section id="sent" title="Requests you sent" count={outgoing.length}>
          {outgoing.length === 0 ? (
            <Empty>
              You haven&apos;t sent any requests yet.{" "}
              <Link href="/" className="text-indigo-600 hover:underline">
                Search for buyers
              </Link>
            </Empty>
          ) : (
            <ul className="divide-y divide-slate-100">
              {outgoing.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <p className="font-medium text-slate-900">
                      {r.toDisplayName} <Badge tone={STATUS_TONE[r.status]}>{r.status}</Badge>
                    </p>
                    <p className="text-sm text-slate-500">
                      {carLabel(r.brand, r.model)} · {r.area} · {timeAgo(r.createdAt, now)}
                    </p>
                  </div>
                  {r.status === "pending" && <RequestActions requestId={r.id} mode="outgoing" />}
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section
          id="listings"
          title="Your listings"
          count={listings.length}
          action={
            <Link href="/list-me" className={buttonClasses("secondary", "px-3 py-1.5")}>
              + New listing
            </Link>
          }
        >
          {listings.length === 0 ? (
            <Empty>List yourself so other buyers can find you.</Empty>
          ) : (
            <ul className="divide-y divide-slate-100">
              {listings.map((l) => (
                <li key={l.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <p className="font-medium text-slate-900">
                      <Link href={`/search?${new URLSearchParams({ brand: l.brandSlug, model: l.modelSlug, city: l.citySlug, area: l.area })}`} className="hover:underline">
                        {carLabel(l.brandSlug, l.modelSlug)}
                      </Link>{" "}
                      <Badge tone={l.status === "active" ? "emerald" : "slate"}>{l.status}</Badge>
                    </p>
                    <p className="text-sm text-slate-500">
                      {l.area}, {getCity(l.citySlug)?.name} · {TIMELINE_LABELS[l.timeline]}
                    </p>
                  </div>
                  <ListingStatusActions listingId={l.id} status={l.status} />
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>

      <aside>
        <Section id="notifications" title="Notifications" count={unread} action={unread > 0 ? <MarkAllReadButton /> : undefined}>
          {notifications.length === 0 ? (
            <Empty>You&apos;re all caught up.</Empty>
          ) : (
            <ul className="space-y-3">
              {notifications.map((n) => (
                <li key={n.id} className={`rounded-lg p-3 text-sm ${n.readAt ? "bg-slate-50" : "bg-indigo-50"}`}>
                  {n.link ? (
                    <Link href={n.link} className="font-medium text-slate-900 hover:underline">
                      {n.title}
                    </Link>
                  ) : (
                    <p className="font-medium text-slate-900">{n.title}</p>
                  )}
                  {n.body && <p className="mt-0.5 text-slate-600">{n.body}</p>}
                  <p className="mt-1 text-xs text-slate-400">{timeAgo(n.createdAt, now)}</p>
                </li>
              ))}
            </ul>
          )}
        </Section>
      </aside>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <h1 className="mb-6 text-2xl font-bold text-slate-900">Dashboard</h1>
      <Suspense
        fallback={
          <div className="grid gap-6 lg:grid-cols-3">
            <Skeleton className="h-96 lg:col-span-2" />
            <Skeleton className="h-64" />
          </div>
        }
      >
        <DashboardContent />
      </Suspense>
    </div>
  );
}
