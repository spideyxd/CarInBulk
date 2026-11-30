/**
 * Home page. Static shell (hero, search, how-it-works, FAQ) is prerendered for
 * fast first paint and SEO; the "trending" block streams live data.
 */
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { trendingDemand } from "@/server/services/listings.service";
import { CAR_BRANDS, carLabel } from "@/lib/catalog/cars";
import { CITIES, getCity } from "@/lib/catalog/cities";
import { JsonLd } from "@/components/json-ld";
import { SearchForm } from "@/components/search-form";
import { Skeleton } from "@/components/ui/primitives";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

const STEPS = [
  { title: "Search your car", body: "Pick the brand, model and your city. Add your area to see buyers closest to you." },
  { title: "Connect with buyers", body: "Send a connect request. When they accept, you both see each other's contact details." },
  { title: "Negotiate together", body: "Walk into the dealer as a group. Multiple confirmed buyers = real bargaining power." },
];

const FAQS = [
  {
    q: "Is CarInBulk free?",
    a: "Yes. Searching, listing yourself and connecting with other buyers is completely free right now.",
  },
  {
    q: "Is my phone number public?",
    a: "No. Others only see your first name, last initial and area. Your number is shared only with people whose connect request you accept.",
  },
  {
    q: "Do you sell cars?",
    a: "No. We help buyers find each other. You deal directly with the dealer of your choice, as a group.",
  },
  {
    q: "Why does buying together help?",
    a: "Dealers have monthly sales targets. A group of confirmed buyers for the same model is valuable to them, which gives you leverage for better prices and extras.",
  },
];

/** Live "most in-demand right now" block (request-time data). */
async function Trending() {
  await connection();
  let rows: Awaited<ReturnType<typeof trendingDemand>> = [];
  try {
    rows = await trendingDemand(6);
  } catch {
    // Non-critical widget: hide on failure (error is logged by the server).
    return null;
  }
  if (rows.length === 0) return null;
  return (
    <section className="mx-auto max-w-6xl px-4 sm:px-6" aria-labelledby="trending-heading">
      <h2 id="trending-heading" className="text-lg font-semibold text-slate-900">
        Trending group buys
      </h2>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map((r) => (
          <li key={`${r.brand}-${r.model}-${r.city}`}>
            <Link
              href={`/cars/${r.brand}/${r.model}/${r.city}`}
              className="flex items-center justify-between rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200 hover:ring-indigo-300"
            >
              <span>
                <span className="block font-medium text-slate-900">{carLabel(r.brand, r.model)}</span>
                <span className="text-sm text-slate-500">{getCity(r.city)?.name ?? r.city}</span>
              </span>
              <span className="rounded-full bg-indigo-50 px-3 py-1 text-sm font-semibold text-indigo-700">
                {r.buyers} {r.buyers === 1 ? "buyer" : "buyers"}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function HomePage() {
  const popular = CAR_BRANDS.flatMap((b) => b.models.slice(0, 2).map((m) => ({ brand: b, model: m }))).slice(0, 12);

  return (
    <div className="space-y-16 pb-8">
      <section className="bg-gradient-to-b from-indigo-50 to-slate-50">
        <div className="mx-auto max-w-6xl px-4 pb-12 pt-14 sm:px-6 sm:pt-20">
          <p className="text-sm font-semibold uppercase tracking-wide text-indigo-600">Group car buying in India</p>
          <h1 className="mt-3 max-w-3xl text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
            Find people buying the same car near you
          </h1>
          <p className="mt-4 max-w-2xl text-lg text-slate-600">
            Connect with other buyers of your car in your city, approach the dealer together and negotiate a better deal.
          </p>
          <div className="mt-8 rounded-2xl bg-white p-5 shadow-lg ring-1 ring-slate-200 sm:p-6">
            <SearchForm />
          </div>
          <p className="mt-3 text-sm text-slate-500">Free to use · Your number stays private until you accept a request</p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 sm:px-6" aria-labelledby="how-heading">
        <h2 id="how-heading" className="text-2xl font-bold text-slate-900">
          How it works
        </h2>
        <ol className="mt-6 grid gap-4 sm:grid-cols-3">
          {STEPS.map((s, i) => (
            <li key={s.title} className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
              <span className="flex size-8 items-center justify-center rounded-full bg-indigo-600 text-sm font-bold text-white">{i + 1}</span>
              <h3 className="mt-3 font-semibold text-slate-900">{s.title}</h3>
              <p className="mt-1 text-sm text-slate-600">{s.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <Suspense fallback={<div className="mx-auto max-w-6xl px-4 sm:px-6"><Skeleton className="h-32 w-full" /></div>}>
        <Trending />
      </Suspense>

      <section className="mx-auto max-w-6xl px-4 sm:px-6" aria-labelledby="popular-heading">
        <h2 id="popular-heading" className="text-2xl font-bold text-slate-900">
          Popular cars
        </h2>
        <ul className="mt-6 flex flex-wrap gap-2">
          {popular.map(({ brand, model }) => (
            <li key={`${brand.slug}-${model.slug}`}>
              <Link
                href={`/cars/${brand.slug}/${model.slug}`}
                className="inline-block rounded-full bg-white px-4 py-2 text-sm text-slate-700 shadow-sm ring-1 ring-slate-200 hover:ring-indigo-300"
              >
                {brand.name} {model.name}
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-sm text-slate-600">
          Available in {CITIES.map((c) => c.name).join(", ")}.{" "}
          <Link href="/cars" className="font-medium text-indigo-600 hover:underline">
            Browse all cars →
          </Link>
        </p>
      </section>

      <section className="mx-auto max-w-3xl px-4 sm:px-6" aria-labelledby="faq-heading">
        <h2 id="faq-heading" className="text-2xl font-bold text-slate-900">
          Frequently asked questions
        </h2>
        <dl className="mt-6 divide-y divide-slate-200 rounded-xl bg-white shadow-sm ring-1 ring-slate-200">
          {FAQS.map((f) => (
            <div key={f.q} className="p-5">
              <dt className="font-semibold text-slate-900">{f.q}</dt>
              <dd className="mt-1 text-sm text-slate-600">{f.a}</dd>
            </div>
          ))}
        </dl>
      </section>

      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: FAQS.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
        }}
      />
    </div>
  );
}
