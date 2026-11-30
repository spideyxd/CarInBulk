/**
 * Supported cities. Buyers are matched within a city; the free-text "area"
 * (locality) narrows results further and ranks nearby buyers first.
 *
 * Like car slugs, city slugs are persisted — never rename an existing slug.
 */

export interface City {
  slug: string;
  name: string;
  state: string;
}

export const CITIES: readonly City[] = [
  { slug: "bengaluru", name: "Bengaluru", state: "Karnataka" },
  { slug: "mumbai", name: "Mumbai", state: "Maharashtra" },
  { slug: "delhi", name: "Delhi", state: "Delhi" },
  { slug: "gurugram", name: "Gurugram", state: "Haryana" },
  { slug: "noida", name: "Noida", state: "Uttar Pradesh" },
  { slug: "hyderabad", name: "Hyderabad", state: "Telangana" },
  { slug: "chennai", name: "Chennai", state: "Tamil Nadu" },
  { slug: "pune", name: "Pune", state: "Maharashtra" },
  { slug: "kolkata", name: "Kolkata", state: "West Bengal" },
  { slug: "ahmedabad", name: "Ahmedabad", state: "Gujarat" },
  { slug: "jaipur", name: "Jaipur", state: "Rajasthan" },
  { slug: "lucknow", name: "Lucknow", state: "Uttar Pradesh" },
];

const cityBySlug = new Map(CITIES.map((c) => [c.slug, c]));

/** Returns the city for a slug, or undefined when unknown. */
export function getCity(citySlug: string): City | undefined {
  return cityBySlug.get(citySlug);
}

/** True when the city slug is supported. */
export function isValidCity(citySlug: string): boolean {
  return cityBySlug.has(citySlug);
}
