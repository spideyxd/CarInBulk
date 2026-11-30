/**
 * Car catalog: brands and their currently popular models in India.
 *
 * WHY STATIC: The catalog changes rarely, is needed on both client (search
 * dropdowns) and server (validation, SEO pages), and being static lets every
 * brand/model SEO page be prerendered at build time.
 *
 * HOW TO EXTEND: add a brand or model below; slugs must be unique and URL-safe
 * (lowercase, hyphenated). Slugs are stored in the database, so NEVER rename an
 * existing slug — add a new one and migrate data instead.
 */

export interface CarModel {
  /** URL/database identifier, e.g. "creta". */
  slug: string;
  /** Human-readable name, e.g. "Creta". */
  name: string;
  /** Body type shown in the UI and used for SEO copy. */
  bodyType: "Hatchback" | "Sedan" | "SUV" | "MUV" | "EV";
}

export interface CarBrand {
  slug: string;
  name: string;
  models: readonly CarModel[];
}

export const CAR_BRANDS: readonly CarBrand[] = [
  {
    slug: "maruti-suzuki",
    name: "Maruti Suzuki",
    models: [
      { slug: "swift", name: "Swift", bodyType: "Hatchback" },
      { slug: "baleno", name: "Baleno", bodyType: "Hatchback" },
      { slug: "dzire", name: "Dzire", bodyType: "Sedan" },
      { slug: "brezza", name: "Brezza", bodyType: "SUV" },
      { slug: "fronx", name: "Fronx", bodyType: "SUV" },
      { slug: "grand-vitara", name: "Grand Vitara", bodyType: "SUV" },
      { slug: "ertiga", name: "Ertiga", bodyType: "MUV" },
      { slug: "wagon-r", name: "Wagon R", bodyType: "Hatchback" },
    ],
  },
  {
    slug: "hyundai",
    name: "Hyundai",
    models: [
      { slug: "creta", name: "Creta", bodyType: "SUV" },
      { slug: "venue", name: "Venue", bodyType: "SUV" },
      { slug: "i20", name: "i20", bodyType: "Hatchback" },
      { slug: "verna", name: "Verna", bodyType: "Sedan" },
      { slug: "exter", name: "Exter", bodyType: "SUV" },
      { slug: "alcazar", name: "Alcazar", bodyType: "SUV" },
    ],
  },
  {
    slug: "tata",
    name: "Tata",
    models: [
      { slug: "nexon", name: "Nexon", bodyType: "SUV" },
      { slug: "punch", name: "Punch", bodyType: "SUV" },
      { slug: "harrier", name: "Harrier", bodyType: "SUV" },
      { slug: "safari", name: "Safari", bodyType: "SUV" },
      { slug: "altroz", name: "Altroz", bodyType: "Hatchback" },
      { slug: "curvv", name: "Curvv", bodyType: "SUV" },
      { slug: "nexon-ev", name: "Nexon EV", bodyType: "EV" },
    ],
  },
  {
    slug: "mahindra",
    name: "Mahindra",
    models: [
      { slug: "xuv700", name: "XUV700", bodyType: "SUV" },
      { slug: "scorpio-n", name: "Scorpio N", bodyType: "SUV" },
      { slug: "thar", name: "Thar", bodyType: "SUV" },
      { slug: "thar-roxx", name: "Thar Roxx", bodyType: "SUV" },
      { slug: "xuv-3xo", name: "XUV 3XO", bodyType: "SUV" },
      { slug: "be-6", name: "BE 6", bodyType: "EV" },
    ],
  },
  {
    slug: "kia",
    name: "Kia",
    models: [
      { slug: "seltos", name: "Seltos", bodyType: "SUV" },
      { slug: "sonet", name: "Sonet", bodyType: "SUV" },
      { slug: "carens", name: "Carens", bodyType: "MUV" },
      { slug: "syros", name: "Syros", bodyType: "SUV" },
    ],
  },
  {
    slug: "toyota",
    name: "Toyota",
    models: [
      { slug: "innova-hycross", name: "Innova Hycross", bodyType: "MUV" },
      { slug: "innova-crysta", name: "Innova Crysta", bodyType: "MUV" },
      { slug: "fortuner", name: "Fortuner", bodyType: "SUV" },
      { slug: "urban-cruiser-hyryder", name: "Urban Cruiser Hyryder", bodyType: "SUV" },
      { slug: "glanza", name: "Glanza", bodyType: "Hatchback" },
    ],
  },
  {
    slug: "honda",
    name: "Honda",
    models: [
      { slug: "city", name: "City", bodyType: "Sedan" },
      { slug: "amaze", name: "Amaze", bodyType: "Sedan" },
      { slug: "elevate", name: "Elevate", bodyType: "SUV" },
    ],
  },
  {
    slug: "mg",
    name: "MG",
    models: [
      { slug: "hector", name: "Hector", bodyType: "SUV" },
      { slug: "astor", name: "Astor", bodyType: "SUV" },
      { slug: "windsor-ev", name: "Windsor EV", bodyType: "EV" },
      { slug: "comet-ev", name: "Comet EV", bodyType: "EV" },
    ],
  },
];

/** O(1) lookup maps built once at module load. */
const brandBySlug = new Map(CAR_BRANDS.map((b) => [b.slug, b]));
const modelByKey = new Map(
  CAR_BRANDS.flatMap((b) => b.models.map((m) => [`${b.slug}/${m.slug}`, m] as const)),
);

/** Returns the brand for a slug, or undefined when unknown. */
export function getBrand(brandSlug: string): CarBrand | undefined {
  return brandBySlug.get(brandSlug);
}

/** Returns the model for a brand/model slug pair, or undefined when unknown. */
export function getModel(brandSlug: string, modelSlug: string): CarModel | undefined {
  return modelByKey.get(`${brandSlug}/${modelSlug}`);
}

/** True when the brand/model combination exists in the catalog. */
export function isValidBrandModel(brandSlug: string, modelSlug: string): boolean {
  return modelByKey.has(`${brandSlug}/${modelSlug}`);
}

/** Display label like "Hyundai Creta"; falls back to slugs for unknown values. */
export function carLabel(brandSlug: string, modelSlug: string): string {
  const brand = getBrand(brandSlug);
  const model = getModel(brandSlug, modelSlug);
  return `${brand?.name ?? brandSlug} ${model?.name ?? modelSlug}`;
}
