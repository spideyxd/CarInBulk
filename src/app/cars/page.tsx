/** /cars — index of all brands and models (static, SEO hub page). */
import type { Metadata } from "next";
import Link from "next/link";
import { CAR_BRANDS } from "@/lib/catalog/cars";
import { breadcrumbLd, JsonLd } from "@/components/json-ld";
import { absoluteUrl } from "@/lib/site";

export const metadata: Metadata = {
  title: "Browse cars — find group buyers by brand and model",
  description: "Browse popular car brands and models in India and find people buying the same car in your city.",
  alternates: { canonical: "/cars" },
};

export default function CarsIndexPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-bold text-slate-900">Browse cars</h1>
      <p className="mt-2 text-slate-600">Pick a model to see buyers in your city.</p>
      <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {CAR_BRANDS.map((brand) => (
          <section key={brand.slug} className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
            <h2 className="text-lg font-semibold">
              <Link href={`/cars/${brand.slug}`} className="text-slate-900 hover:text-indigo-600">
                {brand.name}
              </Link>
            </h2>
            <ul className="mt-3 flex flex-wrap gap-2">
              {brand.models.map((m) => (
                <li key={m.slug}>
                  <Link
                    href={`/cars/${brand.slug}/${m.slug}`}
                    className="inline-block rounded-full bg-slate-100 px-3 py-1 text-sm text-slate-700 hover:bg-indigo-50 hover:text-indigo-700"
                  >
                    {m.name}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <JsonLd data={breadcrumbLd([["Home", absoluteUrl("/")], ["Cars", absoluteUrl("/cars")]])} />
    </div>
  );
}
