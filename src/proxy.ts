/**
 * Proxy (formerly "middleware") — runs before every matched request.
 *
 * 1. Request correlation: guarantees every request carries an `x-request-id`
 *    (reusing one from an upstream load balancer if present) and echoes it in
 *    the response so users/support can quote it when reporting a bug.
 * 2. Optimistic auth redirect: pages that need login bounce to /login when no
 *    session cookie exists. This is a UX shortcut only — real authorisation is
 *    always enforced server-side in services/route handlers.
 * 3. Hard 404s for /cars/* URLs that don't exist in the static catalog.
 */
import { NextResponse, type NextRequest } from "next/server";
import { getBrand, getModel } from "@/lib/catalog/cars";
import { getCity } from "@/lib/catalog/cities";

const REQUEST_ID_HEADER = "x-request-id";
const SESSION_COOKIE = "cib_session";
const PROTECTED_PREFIXES = ["/dashboard", "/list-me"];

/**
 * True when a /cars/... URL refers to a real brand/model/city in the catalog.
 * Checked here (not only in the page) because streamed pages have already sent
 * a 200 status by the time `notFound()` runs; search engines need a real 404.
 */
function isValidCarsPath(pathname: string): boolean {
  // "/cars/<brand>/<model>/<city>" -> ["", "cars", brand, model, city, ...extra]
  const [, , brand, model, city, ...extra] = pathname.split("/");
  if (extra.length > 0) return false;
  if (brand && !getBrand(brand)) return false;
  if (model && !getModel(brand, model)) return false;
  if (city && !getCity(city)) return false;
  return true;
}

export function proxy(request: NextRequest) {
  const requestId = request.headers.get(REQUEST_ID_HEADER) ?? crypto.randomUUID();
  const { pathname, search } = request.nextUrl;

  if (PROTECTED_PREFIXES.some((p) => pathname.startsWith(p)) && !request.cookies.has(SESSION_COOKIE)) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", `${pathname}${search}`);
    const redirect = NextResponse.redirect(loginUrl);
    redirect.headers.set(REQUEST_ID_HEADER, requestId);
    return redirect;
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set(REQUEST_ID_HEADER, requestId);

  if (pathname.startsWith("/cars/") && !isValidCarsPath(pathname.replace(/\/$/, ""))) {
    // Rewrite to an unmatched route so Next.js renders not-found.tsx with HTTP 404.
    const response = NextResponse.rewrite(new URL("/__not-found", request.url), { request: { headers: requestHeaders } });
    response.headers.set(REQUEST_ID_HEADER, requestId);
    return response;
  }

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set(REQUEST_ID_HEADER, requestId);
  return response;
}

export const config = {
  // Skip static assets and image optimisation.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|.*\\.(?:png|jpg|jpeg|svg|webp|ico)$).*)"],
};
