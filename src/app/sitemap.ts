/** /sitemap.xml — every indexable page generated from the static catalog. */
import type { MetadataRoute } from "next";
import { CAR_BRANDS } from "@/lib/catalog/cars";
import { CITIES } from "@/lib/catalog/cities";
import { absoluteUrl } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const entries: MetadataRoute.Sitemap = [
    { url: absoluteUrl("/"), changeFrequency: "daily", priority: 1 },
    { url: absoluteUrl("/cars"), changeFrequency: "weekly", priority: 0.8 },
    { url: absoluteUrl("/privacy"), changeFrequency: "yearly", priority: 0.2 },
    { url: absoluteUrl("/terms"), changeFrequency: "yearly", priority: 0.2 },
  ];
  for (const brand of CAR_BRANDS) {
    entries.push({ url: absoluteUrl(`/cars/${brand.slug}`), changeFrequency: "weekly", priority: 0.7 });
    for (const model of brand.models) {
      entries.push({ url: absoluteUrl(`/cars/${brand.slug}/${model.slug}`), changeFrequency: "daily", priority: 0.7 });
      for (const city of CITIES) {
        entries.push({
          url: absoluteUrl(`/cars/${brand.slug}/${model.slug}/${city.slug}`),
          changeFrequency: "daily",
          priority: 0.6,
        });
      }
    }
  }
  return entries;
}
