# FESHIA API — Mobile Implementation Guide

This folder documents the REST contract the mobile app must implement against.
Everything here is derived from the web client's API layer (`src/api/*.ts` in
`feshia-web`), which is the current source of truth for how the backend behaves.
If a doc and the web code disagree, the web code wins — please report the drift.

| File | Covers |
| --- | --- |
| [client.md](./client.md) | HTTP client, base URL, auth tokens, refresh flow, envelope, pagination, errors |
| [types.md](./types.md) | Shared TypeScript types (`types.ts`, also copied into this folder) |
| [authApi.md](./authApi.md) | Login, session, password flows, invitation registration |
| [publicApi.md](./publicApi.md) | Public catalogue, CMS content, enquiries, AI search/chat |
| [studentApi.md](./studentApi.md) | Registered-student dashboard, enquiries, appointments, blogs, payments |
| [crmApi.md](./crmApi.md) | Customer Rep lead queue, activities, appointments & availability, handover, payments |
| [applicationsApi.md](./applicationsApi.md) | Application Admin handovers, application tracking |
| [cmsApi.md](./cmsApi.md) | Article Admin blogs/events/FAQs/CMS sections |
| [adminApi.md](./adminApi.md) | Super Admin users, reports, settings, sync, payments |
| [notificationsApi.md](./notificationsApi.md) | Notifications + account profile update |
| [uploadsApi.md](./uploadsApi.md) | Signed Cloudinary uploads (single & batch) |

## Base URL

```
https://feshia-api.onrender.com/api/v1
```

The web app allows overriding it with `VITE_API_BASE_URL`; on mobile use the
equivalent build-config/env value. **All paths in these docs are relative to
this base** — e.g. `GET /student/enquiries` means
`GET {base}/student/enquiries`. Do not append `/api/v1` again.

## Conventions (apply to every endpoint)

### Response envelope

Success responses are wrapped:

```json
{ "success": true, "data": { "...": "..." }, "timestamp": "2026-12-11T18:53:09.247Z" }
```

- Always read the payload from `data` (`unwrapEnvelope` in `client.ts` does
  this and tolerates unwrapped payloads).
- Paginated responses carry pagination in a **top-level sibling** `meta`
  (next to `data`, not inside it): `{ success, data: [...], meta: { total, page, limit, totalPages } }`.
- Some list endpoints return `data` as a bare array, others as `{ items: [...] }`
  or `{ payments: [...] }`. Port the web client's normalizers rather than
  assuming one shape.

### Errors

Error bodies follow NestJS conventions:
`{ "success": false, "statusCode": 400, "error": "Bad Request", "message": "..." | ["...", "..."] }`.

Surface `message` (join arrays with `", "`) to the user; fall back to
`error`, then a generic message (`extract_message` in `client.ts` implements
the web behaviour).

### Authentication

- `Authorization: Bearer <accessToken>` on every non-public endpoint (see [client.md](./client.md)).
- On `401`, refresh once via `POST /auth/refresh` and retry; queue concurrent
  requests behind the single in-flight refresh. Login/refresh/register-invited
  never trigger the refresh-retry path.
- Store tokens in secure storage on mobile (the web uses `localStorage` keys
  `feshia_access_token` / `feshia_refresh_token` / `feshia_current_user`).

### Roles and home routes

| Role | Home |
| --- | --- |
| `REGISTERED_STUDENT` | `/student` |
| `CUSTOMER_REP` | `/crm` |
| `APPLICATION_ADMIN` | `/applications` |
| `ARTICLE_ADMIN` | `/cms` |
| `SUPER_ADMIN` | `/admin` |

Route/area access is role-gated server-side too — expect `401/403` when a role
calls another area's endpoints. Documented per-file below.

### Status-code mappings (important)

The API uses **codes**; the web UI displays **labels**. Mobile must apply the
same translations (full tables in each domain doc):

- **Lead status** (CRM): API `NEW, CONTACTED, FOLLOW_UP, QUALIFIED, TRANSFERRED, UNQUALIFIED, CLOSED`
  ↔ labels `New Lead, Contacted, Follow-up Required, Qualified, Transferred, Not Interested, Closed`.
  Note the collapse: `Contact Attempted`/`Awaiting Response`/`Interested` all map onto API codes.
- **Application status**: API `HANDOVER_ACCEPTED … ADMISSION_COMPLETED, NOT_PROCEEDING, CLOSED`
  (13 values) ↔ title-case labels. See [applicationsApi.md](./applicationsApi.md).
- **Student-facing enquiry status**: derived client-side from lead/app status;
  never invent statuses — reuse the label maps in [studentApi.md](./studentApi.md).
- **Enquiry source**: web values `UNIVERSITY_KNOW_MORE, TALK_TO_CONSULTANT, CONTACT_US`
  are sent to the API as `UNIVERSITY_PAGE` / `WEBSITE`; `DESTINATION_PAGE, AI_SEARCH, AI_CHATBOT`
  pass through unchanged.
- **CMS sections**: the API key for the home hero is `hero`; the app-facing key is `home_hero`.
- **Payments**: paid = `PAID | SUCCESS | SUCCEEDED | COMPLETED | VERIFIED` (case-insensitive).

### Normalization warning

Several endpoints return nested relations (`admin`, `student`, `university`,
`enquiry`, `assignedRep`, `ownerAdmin`) and/or snake_case variants
(`authorization_url`, `access_code`) alongside flat fields. The web layer
normalizes all of these into the flat types in [types.md](./types.md).
**Port those normalizers** (they are documented per file) instead of exposing
raw payloads to screens.

### Cache invalidation (mobile equivalent of TanStack Query keys)

The web app invalidates query keys after mutations (e.g. posting a follow-up
invalidates the enquiry detail; logging an activity invalidates the lead).
On mobile, mirror this: after a mutation, refetch/invalidate the affected
list + detail queries (and the counterpart role's views where documented).
Each domain file lists the invalidations the web performs.

### Payments & receipts (summary)

1. `GET /payments/config` → fee config (public key presence, amount, currency, enabled).
2. A payment record exists per qualified enquiry (`lead.payment` / `GET /student/payments`).
3. Initialise: `POST /student/payments/{id}/initialize` → `{ reference, authorizationUrl, accessCode, publicKey }`.
4. Complete checkout (Paystack inline via `accessCode`, else redirect to `authorizationUrl`),
   then verify: `GET /student/payments/verify/{reference}` (also called automatically
   on return via `?reference=`/`?trxref=` deeplink params).
5. Receipts are **blob downloads** (PDF, or HTML fallback by content-type):
   student `GET /student/payments/{id}/receipt`, staff/admin `GET /payments/{id}/receipt`.
   On mobile, save/share the blob instead of opening a browser download.

### Uploads (summary)

Files never go through the API server: `POST /uploads/signature` (auth required)
returns a short-lived Cloudinary signature, the client uploads the file
directly to Cloudinary with plain `axios`/fetch (no `Authorization` header),
and stores the returned `secure_url`. See [uploadsApi.md](./uploadsApi.md).

## Suggested mobile implementation order

1. `client` (HTTP + auth refresh + envelope/errors) — [client.md](./client.md)
2. `auth` + role routing — [authApi.md](./authApi.md)
3. `public` catalogue + enquiry submission — [publicApi.md](./publicApi.md)
4. `student` area (dashboard, enquiries/chat, appointments, blogs, payments) — [studentApi.md](./studentApi.md)
5. `uploads` (needed by blogs, chat attachments, CMS) — [uploadsApi.md](./uploadsApi.md)
6. Staff areas as needed: `crm` → `applications` → `cms` → `admin`, plus `notifications` for all roles.
