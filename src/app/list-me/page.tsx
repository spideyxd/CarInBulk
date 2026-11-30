/** /list-me — "Add me to the list" (requires login; pre-filled from search). */
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getCurrentUser } from "@/server/auth/session";
import { ListingForm } from "@/components/listing-form";
import { Skeleton } from "@/components/ui/primitives";

export const metadata: Metadata = {
  title: "Add yourself to the list",
  robots: { index: false, follow: false },
};

async function ListMeContent({ searchParams }: { searchParams: PageProps<"/list-me">["searchParams"] }) {
  const params = await searchParams;
  const user = await getCurrentUser();
  const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

  if (!user) {
    // Proxy already redirects when no cookie exists; this covers expired/invalid sessions.
    const qs = new URLSearchParams(Object.entries(params).flatMap(([k, v]) => (v ? [[k, first(v)!]] : [])));
    redirect(`/login?next=${encodeURIComponent(`/list-me${qs.size ? `?${qs}` : ""}`)}`);
  }

  return (
    <ListingForm
      defaults={{
        name: user.name ?? "",
        brand: first(params.brand),
        model: first(params.model),
        city: first(params.city),
        area: first(params.area),
      }}
    />
  );
}

export default function ListMePage({ searchParams }: PageProps<"/list-me">) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <h1 className="text-2xl font-bold text-slate-900">Add yourself to the list</h1>
      <p className="mt-1 text-sm text-slate-600">
        Other buyers of the same car in your city will be able to find you and send a connect request.
      </p>
      <div className="mt-8 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200 sm:p-8">
        <Suspense fallback={<Skeleton className="h-96 w-full" />}>
          <ListMeContent searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}
