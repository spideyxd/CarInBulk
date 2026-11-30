import type { Metadata } from "next";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Terms of use",
  alternates: { canonical: "/terms" },
};

/** NOTE: Template text — get legal review before launch (see docs/LAUNCH_CHECKLIST.md). */
export default function TermsPage() {
  return (
    <article className="mx-auto max-w-3xl px-4 py-12 text-slate-700 sm:px-6 [&_h2]:mt-8 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-slate-900 [&_p]:mt-3">
      <h1 className="text-3xl font-bold text-slate-900">Terms of use</h1>
      <h2>What {SITE.name} is</h2>
      <p>
        {SITE.name} helps people who intend to buy the same car find each other. We are not a dealer, broker or seller, and we do not
        guarantee any discount or deal.
      </p>
      <h2>Your responsibilities</h2>
      <p>
        Provide accurate information, be respectful when contacting other users, and do not use the platform for spam, sales
        solicitation or any unlawful purpose.
      </p>
      <h2>Deals with dealers</h2>
      <p>Any purchase is solely between you and the dealer. Please verify all terms before paying.</p>
      <h2>Changes</h2>
      <p>We may update these terms; continued use means you accept the updated terms.</p>
    </article>
  );
}
