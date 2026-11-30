/**
 * Feature flags. Centralised so business rules can be toggled from config
 * without code changes at call sites.
 */
import "server-only";
import { env } from "@/server/env";

export const features = {
  /**
   * When true, contacting a buyer requires payment. At launch this is false
   * (free). Flipping it on returns HTTP 402 from POST /api/connect until a
   * payment provider is integrated — see docs/ROADMAP.md "Paid contact unlock".
   */
  paidContact: () => env().PAID_CONTACT_ENABLED,
};
