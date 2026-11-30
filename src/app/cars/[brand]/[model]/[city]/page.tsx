/**
 * /cars/[brand]/[model]/[city] — the canonical, indexable "buyers of X in Y"
 * page (programmatic SEO). Static copy is prerendered; buyer list streams live.
 */
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CAR_BRANDS, getBrand, getModel } from "@/lib/catalog/cars";
import { CITIES, getCity } from "@/lib/catalog/cities";
import { breadcrumbLd, JsonLd } from "@/components/json-ld";
import { SearchResults, SearchResultsSkeleton } from "@/components/search-results";
import { absoluteUrl } from "@/lib/site";

export function generateStaticParams() {
  return CAR_BRANDS.flatMap((b) =>
    b.models.flatMap((m) => CITIES.map((c) => ({ brand: b.slug, model: m.slug, city: c.slug }))),
  );
}

async function resolve(params: PageProps<"/cars/[brand]/[model]/[city]">["params"]) {
  const { brand: b, model: m, city: c } = await params;
  const brand = getBrand(b);
  const model = getModel(b, m);
  const city = getCity(c);
  return brand && model && city ? { brand, model, city } : null;
}

export async function generateMetadata({ params }: PageProps<"/cars/[brand]/[model]/[city]">): Promise<Metadata> {
  const r = await resolve(params);
  if (!r) return {};
  const name = `${r.brand.name} ${r.model.name}`;
  const path = `/cars/${r.brand.slug}/${r.model.slug}/${r.city.slug}`;
  return {
    title: `${name} buyers in ${r.city.name} — group deal`,
    description: `Find people buying a ${name} in ${r.city.name}. Connect for free and negotiate a group discount with ${r.city.name} dealers.`,
    alternates: { canonical: path },
    openGraph: { title: `${name} buyers in ${r.city.name}`, url: absoluteUrl(path) },
  };
}

export default async function ModelCityPage({ params }: PageProps<"/cars/[brand]/[model]/[city]">) {
  const r = await resolve(params);
  if (!r) notFound();
  const { brand, model, city } = r;
  const name = `${brand.name} ${model.name}`;

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <nav className="text-sm text-slate-500" aria-label="Breadcrumb">
        <Link href="/cars" className="hover:underline">
          Cars
        </Link>{" "}
        /{" "}
        <Link href={`/cars/${brand.slug}`} className="hover:underline">
          {brand.name}
        </Link>{" "}
        /{" "}
        <Link href={`/cars/${brand.slug}/${model.slug}`} className="hover:underline">
          {model.name}
        </Link>{" "}
        / {city.name}
      </nav>
      <h1 className="mt-2 text-3xl font-bold text-slate-900">
        {name} buyers in {city.name}
      </h1>
      <p className="mt-2 text-slate-600">
        These people in {city.name}, {city.state} are planning to buy a {name}. Connect with them and approach a dealer together
        for better pricing, free accessories or extended warranty.
      </p>

      <div className="mt-8">
        <Suspense fallback={<SearchResultsSkeleton />}>
          <SearchResults filters={{ brand: brand.slug, model: model.slug, city: city.slug, area: undefined, page: 1 }} />
        </Suspense>
      </div>

      <section className="mt-12" aria-labelledby="other-cities">
        <h2 id="other-cities" className="text-lg font-semibold text-slate-900">
          {model.name} buyers in other cities
        </h2>
        <ul className="mt-3 flex flex-wrap gap-2">
          {CITIES.filter((c) => c.slug !== city.slug).map((c) => (
            <li key={c.slug}>
              <Link
                href={`/cars/${brand.slug}/${model.slug}/${c.slug}`}
                className="inline-block rounded-full bg-white px-3 py-1 text-sm text-slate-700 ring-1 ring-slate-200 hover:ring-indigo-300"
              >
                {c.name}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <JsonLd
        data={breadcrumbLd([
          ["Home", absoluteUrl("/")],
          ["Cars", absoluteUrl("/cars")],
          [brand.name, absoluteUrl(`/cars/${brand.slug}`)],
          [model.name, absoluteUrl(`/cars/${brand.slug}/${model.slug}`)],
          [city.name, absoluteUrl(`/cars/${brand.slug}/${model.slug}/${city.slug}`)],
        ])}
      />
    </div>
  );
}
