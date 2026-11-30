/** /cars/[brand]/[model] — model landing page with links to every city. */
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { countActiveBuyers } from "@/server/services/listings.service";
import { CAR_BRANDS, getBrand, getModel } from "@/lib/catalog/cars";
import { CITIES } from "@/lib/catalog/cities";
import { breadcrumbLd, JsonLd } from "@/components/json-ld";
import { SearchForm } from "@/components/search-form";
import { Skeleton } from "@/components/ui/primitives";
import { absoluteUrl } from "@/lib/site";

export function generateStaticParams() {
  return CAR_BRANDS.flatMap((b) => b.models.map((m) => ({ brand: b.slug, model: m.slug })));
}

export async function generateMetadata({ params }: PageProps<"/cars/[brand]/[model]">): Promise<Metadata> {
  const { brand: b, model: m } = await params;
  const brand = getBrand(b);
  const model = getModel(b, m);
  if (!brand || !model) return {};
  const name = `${brand.name} ${model.name}`;
  return {
    title: `${name} group buy — find other ${name} buyers near you`,
    description: `Buying a ${name}? Find other ${name} buyers in your city, connect, and negotiate a better group deal with the dealer.`,
    alternates: { canonical: `/cars/${brand.slug}/${model.slug}` },
    openGraph: { title: `${name} group buy`, url: absoluteUrl(`/cars/${brand.slug}/${model.slug}`) },
  };
}

/** Live total of active buyers across all cities. */
async function BuyerCount({ brand, model }: { brand: string; model: string }) {
  await connection();
  const total = await countActiveBuyers(brand, model).catch(() => null);
  if (total === null) return null;
  return (
    <p className="mt-3 inline-flex rounded-full bg-indigo-50 px-3 py-1 text-sm font-medium text-indigo-700">
      {total === 0 ? "Be the first buyer to list yourself" : `${total} active ${total === 1 ? "buyer" : "buyers"} across India`}
    </p>
  );
}

export default async function ModelPage({ params }: PageProps<"/cars/[brand]/[model]">) {
  const { brand: b, model: m } = await params;
  const brand = getBrand(b);
  const model = getModel(b, m);
  if (!brand || !model) notFound();
  const name = `${brand.name} ${model.name}`;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <nav className="text-sm text-slate-500" aria-label="Breadcrumb">
        <Link href="/cars" className="hover:underline">
          Cars
        </Link>{" "}
        /{" "}
        <Link href={`/cars/${brand.slug}`} className="hover:underline">
          {brand.name}
        </Link>{" "}
        / {model.name}
      </nav>
      <h1 className="mt-2 text-3xl font-bold text-slate-900">{name} group buying</h1>
      <p className="mt-2 max-w-2xl text-slate-600">
        Planning to buy a {name} ({model.bodyType})? Find other buyers in your city and approach the dealer together for a better deal.
      </p>
      <Suspense fallback={<Skeleton className="mt-3 h-7 w-56" />}>
        <BuyerCount brand={brand.slug} model={model.slug} />
      </Suspense>

      <div className="mt-8 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
        <SearchForm defaults={{ brand: brand.slug, model: model.slug }} compact />
      </div>

      <h2 className="mt-10 text-xl font-semibold text-slate-900">{name} buyers by city</h2>
      <ul className="mt-4 grid gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {CITIES.map((c) => (
          <li key={c.slug}>
            <Link
              href={`/cars/${brand.slug}/${model.slug}/${c.slug}`}
              className="block rounded-lg bg-white px-4 py-3 text-sm text-slate-700 shadow-sm ring-1 ring-slate-200 hover:ring-indigo-300"
            >
              {model.name} in {c.name}
            </Link>
          </li>
        ))}
      </ul>

      <JsonLd
        data={breadcrumbLd([
          ["Home", absoluteUrl("/")],
          ["Cars", absoluteUrl("/cars")],
          [brand.name, absoluteUrl(`/cars/${brand.slug}`)],
          [model.name, absoluteUrl(`/cars/${brand.slug}/${model.slug}`)],
        ])}
      />
    </div>
  );
}
