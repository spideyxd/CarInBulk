/**
 * GET  /api/listings?brand=&model=&city=&area=&fuel=&timeline=&page=  — search (public, anonymised)
 * POST /api/listings                                                  — create my listing (auth)
 */
import { getCurrentUser, requireUser } from "@/server/auth/session";
import { enforceRateLimit } from "@/server/http/rate-limit";
import { apiHandler, clientIp, ok, parseJson } from "@/server/http/api-handler";
import { createListing, searchListings } from "@/server/services/listings.service";
import { createListingSchema, searchFiltersSchema } from "@/lib/validation/schemas";

export const GET = apiHandler("GET /api/listings", async ({ req }) => {
  await enforceRateLimit(`search:ip:${clientIp(req)}`, 120, 60 * 1000);
  const filters = searchFiltersSchema.parse(Object.fromEntries(req.nextUrl.searchParams));
  const viewer = await getCurrentUser();
  const result = await searchListings(filters, viewer?.id);
  return ok(result);
});

export const POST = apiHandler("POST /api/listings", async ({ req }) => {
  const user = await requireUser();
  await enforceRateLimit(`listing-create:user:${user.id}`, 10, 60 * 60 * 1000);
  const input = await parseJson(req, createListingSchema);
  const listing = await createListing(user.id, input);
  return ok({ listing }, { status: 201 });
});
