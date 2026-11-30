import type { Metadata } from "next";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Privacy policy",
  alternates: { canonical: "/privacy" },
};

/**
 * NOTE: Template text — have it reviewed by a lawyer for compliance with India's
 * Digital Personal Data Protection Act, 2023 before launch (see docs/LAUNCH_CHECKLIST.md).
 */
export default function PrivacyPage() {
  return (
    <article className="mx-auto max-w-3xl px-4 py-12 text-slate-700 sm:px-6 [&_h2]:mt-8 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-slate-900 [&_p]:mt-3">
      <h1 className="text-3xl font-bold text-slate-900">Privacy policy</h1>
      <h2>What we collect</h2>
      <p>Your mobile number (for login), your name, and the car, city, area and timeline you list.</p>
      <h2>Who can see it</h2>
      <p>
        Other users see only your first name, last initial, area and car preferences. Your full name and mobile number are shared
        only with users whose connect request you accept, or who accept yours.
      </p>
      <h2>How we use it</h2>
      <p>To log you in, show your listing to matching buyers, and notify you about connect requests and new matching buyers.</p>
      <h2>Your choices</h2>
      <p>You can pause or close your listing anytime from your dashboard. To delete your account, contact us.</p>
      <h2>Contact</h2>
      <p>For privacy questions, contact the {SITE.name} team.</p>
    </article>
  );
}
