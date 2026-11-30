/** Site-wide constants used for SEO, metadata and branding. */
export const SITE = {
  name: "CarInBulk",
  tagline: "Find people buying the same car near you",
  description:
    "CarInBulk connects people in your city who are buying the same car, so you can approach a dealer together and negotiate a better group deal.",
  /** Canonical origin. Set NEXT_PUBLIC_SITE_URL in each environment. */
  url: (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, ""),
  locale: "en_IN",
} as const;

/** Builds an absolute URL for a path (used by sitemap, canonical tags, JSON-LD). */
export function absoluteUrl(path = "/"): string {
  return `${SITE.url}${path.startsWith("/") ? path : `/${path}`}`;
}
