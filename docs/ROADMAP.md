# Roadmap

## 1. Paid contact unlock (monetisation)

The switch already exists: setting `PAID_CONTACT_ENABLED=true` makes `POST /api/connect` return **402 PAYMENT_REQUIRED**.
To make it real:

1. Integrate **Razorpay** (UPI-friendly). Add a `payments` table: `id, user_id, listing_id, amount, status, provider_order_id, created_at`.
2. Add `POST /api/payments/order` to create a Razorpay order, and `POST /api/payments/webhook` to verify the signature and mark the payment paid.
3. In `sendConnectRequest` (`src/server/services/connect.service.ts`), replace the 402 throw with a check for a paid
   payment covering that listing (or an active pass).
4. In `ConnectButton`, handle the 402 response by opening Razorpay Checkout, then retry the connect.

Pricing ideas to reduce buyer frustration:
- Charge only when the request is **accepted**, or auto-refund if there's no reply within 48h.
- Offer a "group pass": ₹99 for unlimited connects on one model for 30 days.
- Keep it free for buyers and charge **dealers** for verified group leads instead.

## 2. Notifications outside the app

`notifications` rows already act as an outbox. Add a worker (cron or a queue such as Inngest or BullMQ) that delivers
unsent rows over **WhatsApp** (Gupshup, Interakt or the Meta Cloud API) or SMS, and add a `delivered_at` column.

## 3. Better matching

- Fuzzy area matching: Postgres `pg_trgm` index on `listings.area`.
- Radius search: geocode the pincode, store lat/lng and use PostGIS `ST_DWithin`.
- Filter by variant and transmission in the search UI (the API already supports fuel and timeline).

## 4. Trust & safety

- Report or block a user. Admin moderation view.
- "Log out of all devices": add a `session_version` column on users and embed it in the JWT.
- Optional profile verification badges.

## 5. Group formation

Once 3 or more buyers connect around one car and city, offer a **group chat** or a shared group page, and an
"invite dealers to bid" flow. This builds on the dealer-referral revenue model.
