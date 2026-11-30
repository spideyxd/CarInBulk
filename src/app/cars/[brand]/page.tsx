/** /cars/[brand] — brand landing page (prerendered for every catalog brand). */
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CAR_BRANDS, getBrand } from "@/lib/catalog/cars";
import { breadcrumbLd, JsonLd } from "@/components/json-ld";
import { absoluteUrl } from "@/lib/site";

export function generateStaticParams() {
  return CAR_BRANDS.map((b) => ({ brand: b.slug }));
}

export async function generateMetadata({ params }: PageProps<"/cars/[brand]">): Promise<Metadata> {
  const brand = getBrand((await params).brand);
  if (!brand) return {};
  return {
    title: `${brand.name} group buying — find other ${brand.name} buyers`,
    description: `Find people buying a ${brand.name} in your city. Team up and negotiate a better group deal at the dealership.`,
    alternates: { canonical: `/cars/${brand.slug}` },
  };
}

export default async function BrandPage({ params }: PageProps<"/cars/[brand]">) {
  const brand = getBrand((await params).brand);
  if (!brand) notFound();

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <nav className="text-sm text-slate-500" aria-label="Breadcrumb">
        <Link href="/cars" className="hover:underline">
          Cars
        </Link>{" "}
        / {brand.name}
      </nav>
      <h1 className="mt-2 text-3xl font-bold text-slate-900">{brand.name} buyers</h1>
      <p className="mt-2 max-w-2xl text-slate-600">
        Choose a {brand.name} model to find people in your city buying the same car.
      </p>
      <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {brand.models.map((m) => (
          <li key={m.slug}>
            <Link
              href={`/cars/${brand.slug}/${m.slug}`}
              className="block rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-200 hover:ring-indigo-300"
            >
              <span className="block font-semibold text-slate-900">
                {brand.name} {m.name}
              </span>
              <span className="text-sm text-slate-500">{m.bodyType}</span>
            </Link>
          </li>
        ))}
      </ul>
      <JsonLd
        data={breadcrumbLd([
          ["Home", absoluteUrl("/")],
          ["Cars", absoluteUrl("/cars")],
          [brand.name, absoluteUrl(`/cars/${brand.slug}`)],
        ])}
      />
    </div>
  );
}
