/**
 * Server component: runs the buyer search and renders results.
 * Shared by /search and the SEO city pages (/cars/[brand]/[model]/[city]).
 *
 * Empty results are the most important state for growth: instead of a dead end
 * we invite the visitor to add themselves so future searchers find them.
 */
import Link from "next/link";
import { connection } from "next/server";
import { getCurrentUser } from "@/server/auth/session";
import { searchListings } from "@/server/services/listings.service";
import { carLabel } from "@/lib/catalog/cars";
import { getCity } from "@/lib/catalog/cities";
import type { SearchFilters } from "@/lib/validation/schemas";
import { buttonClasses, Skeleton } from "@/components/ui/primitives";
import { ListingCard } from "./listing-card";

function listMeHref(filters: SearchFilters) {
  const params = new URLSearchParams({ brand: filters.brand, model: filters.model, city: filters.city });
  if (filters.area) params.set("area", filters.area);
  return `/list-me?${params}`;
}

function pageHref(filters: SearchFilters, page: number) {
  const params = new URLSearchParams({ brand: filters.brand, model: filters.model, city: filters.city });
  if (filters.area) params.set("area", filters.area);
  if (page > 1) params.set("page", String(page));
  return `/search?${params}`;
}

export async function SearchResults({ filters }: { filters: SearchFilters }) {
  await connection(); // always fresh, per-request data
  const viewer = await getCurrentUser();
  const result = await searchListings(filters, viewer?.id);
  const car = carLabel(filters.brand, filters.model);
  const city = getCity(filters.city)?.name ?? filters.city;
  const now = new Date();

  if (result.total === 0) {
    return (
      <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-white px-6 py-12 text-center">
        <h2 className="text-lg font-semibold text-slate-900">No one is listed for {car} in {city} yet</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">
          Be the first! Add yourself and we&apos;ll notify you as soon as another buyer joins, so you can plan a group deal together.
        </p>
        <Link href={listMeHref(filters)} className={buttonClasses("primary", "mt-6")}>
          Add me to the list
        </Link>
      </div>
    );
  }

  return (
    <section aria-labelledby="results-heading" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="results-heading" className="text-base font-semibold text-slate-900">
          {result.total} {result.total === 1 ? "buyer" : "buyers"} looking for {car} in {city}
        </h2>
        <Link href={listMeHref(filters)} className={buttonClasses("secondary", "py-2")}>
          Add me to this list
        </Link>
      </div>

      <ul className="space-y-3">
        {result.items.map((listing) => (
          <ListingCard key={listing.id} listing={listing} now={now} />
        ))}
      </ul>

      {result.totalPages > 1 && (
        <nav className="flex items-center justify-between pt-2" aria-label="Pagination">
          {result.page > 1 ? (
            <Link href={pageHref(filters, result.page - 1)} className={buttonClasses("secondary", "py-2")}>
              ← Previous
            </Link>
          ) : (
            <span />
          )}
          <span className="text-sm text-slate-500">
            Page {result.page} of {result.totalPages}
          </span>
          {result.page < result.totalPages ? (
            <Link href={pageHref(filters, result.page + 1)} className={buttonClasses("secondary", "py-2")}>
              Next →
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </section>
  );
}

/** Suspense fallback matching the results layout (avoids layout shift). */
export function SearchResultsSkeleton() {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading buyers">
      <Skeleton className="h-6 w-64" />
      {Array.from({ length: 3 }, (_, i) => (
        <Skeleton key={i} className="h-28 w-full" />
      ))}
    </div>
  );
}
