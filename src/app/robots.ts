/** /robots.txt — allow public pages, keep private/utility routes out of the index. */
import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/api/", "/dashboard", "/login", "/list-me", "/search"] }],
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
