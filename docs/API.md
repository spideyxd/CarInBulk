# REST API

Base path: `/api`. All bodies are JSON. Auth is the `cib_session` HttpOnly cookie set by OTP verification.
Mutating requests from browsers must be same-origin.

## Error format

Every error uses this shape. The `requestId` is also sent in the `x-request-id` header.

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "Enter a valid 10-digit Indian mobile number",
             "details": [{ "path": "phone", "message": "…" }], "requestId": "uuid" } }
```

| code | HTTP |
|---|---|
| `VALIDATION_ERROR`, `BAD_REQUEST` | 400 |
| `UNAUTHENTICATED` | 401 |
| `PAYMENT_REQUIRED` | 402 (only when `PAID_CONTACT_ENABLED=true`) |
| `FORBIDDEN` | 403 |
| `NOT_FOUND` | 404 |
| `CONFLICT` | 409 |
| `RATE_LIMITED` | 429 |
| `INTERNAL_ERROR` | 500 |

## Endpoints

### Auth
| Method & path | Body | Notes |
|---|---|---|
| `POST /auth/otp/request` | `{ phone }` | 10/15min per IP, 5/hour per phone, 30s cooldown. Dev may return `devCode`. |
| `POST /auth/otp/verify` | `{ phone, code }` | Sets the session cookie. Returns `{ ok, isNewUser }`. |
| `POST /auth/logout` | – | Clears the cookie. |
| `GET /auth/me` | – | `{ user: { id, name, phone } \| null }` |

### Listings
| Method & path | Body / query | Auth |
|---|---|---|
| `GET /listings?brand=&model=&city=&area=&fuel=&timeline=&page=` | query | optional. Excludes your own listings and adds `viewerRequestStatus` |
| `POST /listings` | `{ name, brand, model, city, area, timeline, pincode?, variant?, fuel?, transmission?, note? }` | required. 409 if you already have an active listing for that car+city |
| `PATCH /listings/:id` | `{ status: "active" \| "paused" \| "purchased" }` | owner only |

Search response:
```json
{ "items": [{ "id", "displayName": "Rahul S.", "area", "variant", "fuel", "transmission",
              "timeline", "note", "createdAt", "isNearby", "viewerRequestStatus" }],
  "total": 3, "page": 1, "pageSize": 20, "totalPages": 1 }
```

### Connect requests
| Method & path | Body | Auth |
|---|---|---|
| `POST /connect` | `{ listingId, message? }` | required. Idempotent, max 30/day |
| `PATCH /connect/:id` | `{ action: "accept" \| "decline" }` (recipient) or `{ action: "cancel" }` (sender) | required |

### Other
| Method & path | Notes |
|---|---|
| `POST /notifications/read` | `{ ids? }`. Marks all (or the given) notifications as read |
| `GET /health` | `200 {status:"ok",database:"up"}` or `503`. Use for load-balancer and uptime checks |
| `POST /client-log` | Browser error reports (used by `instrumentation-client.ts`) |
