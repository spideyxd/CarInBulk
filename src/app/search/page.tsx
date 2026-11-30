/**
 * /search?brand=&model=&city=&area= — search results.
 * Not indexed (query-string pages); the canonical, indexable equivalents are
 * the /cars/[brand]/[model]/[city] pages.
 */
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { carLabel } from "@/lib/catalog/cars";
import { getCity } from "@/lib/catalog/cities";
import { searchFiltersSchema } from "@/lib/validation/schemas";
import { SearchForm } from "@/components/search-form";
import { SearchResults, SearchResultsSkeleton } from "@/components/search-results";
import { Alert } from "@/components/ui/primitives";

export async function generateMetadata({ searchParams }: PageProps<"/search">): Promise<Metadata> {
  const parsed = searchFiltersSchema.safeParse(await searchParams);
  const title = parsed.success
    ? `${carLabel(parsed.data.brand, parsed.data.model)} buyers in ${getCity(parsed.data.city)?.name}`
    : "Search buyers";
  return { title, robots: { index: false, follow: true } };
}

/** Reads search params at request time, then renders form + results. */
async function SearchContent({ searchParams }: { searchParams: PageProps<"/search">["searchParams"] }) {
  const raw = await searchParams;
  const parsed = searchFiltersSchema.safeParse(raw);
  const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const defaults = { brand: first(raw.brand), model: first(raw.model), city: first(raw.city), area: first(raw.area) };

  return (
    <>
      <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
        <SearchForm defaults={defaults} compact />
      </div>
      <div className="mt-8">
        {parsed.success ? (
          <Suspense key={JSON.stringify(parsed.data)} fallback={<SearchResultsSkeleton />}>
            <SearchResults filters={parsed.data} />
          </Suspense>
        ) : (
          <Alert tone="info">Select a brand, model and city to find buyers.</Alert>
        )}
      </div>
      {parsed.success && (
        <p className="mt-6 text-sm text-slate-500">
          Tip: bookmark{" "}
          <Link href={`/cars/${parsed.data.brand}/${parsed.data.model}/${parsed.data.city}`} className="text-indigo-600 hover:underline">
            this car&apos;s city page
          </Link>{" "}
          to check back for new buyers.
        </p>
      )}
    </>
  );
}

export default function SearchPage({ searchParams }: PageProps<"/search">) {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <h1 className="mb-6 text-2xl font-bold text-slate-900">Find buyers for your car</h1>
      <Suspense fallback={<SearchResultsSkeleton />}>
        <SearchContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
