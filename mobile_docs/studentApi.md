# studentApi — registered student area

Source: `src/api/studentApi.ts`. **Auth required** (bearer, role
`REGISTERED_STUDENT`) for everything except `GET /payments/config`.
All payloads are envelope-wrapped (`data`).

| Method | Path | Description |
| --- | --- | --- |
| GET | `/student/dashboard` | Dashboard summary + recent lists |
| GET | `/student/profile` | Own profile (user + student profile) |
| PATCH | `/student/profile` | Update profile |
| GET | `/student/enquiries` | Own enquiries (array, no pagination) |
| GET | `/student/enquiries/{id}` | Enquiry detail + activities + progress + payment |
| POST | `/student/enquiries/{id}/follow-ups` | Send a follow-up message (+attachments) |
| GET | `/student/appointments/slots?date=YYYY-MM-DD` | Bookable slots for a date |
| GET | `/student/appointments` | Own appointments |
| POST | `/student/appointments` | Book appointment |
| PATCH | `/student/appointments/{id}/cancel` | Cancel appointment |
| PATCH | `/student/appointments/{id}/reschedule-response` | Accept/reject a rep-proposed reschedule |
| GET | `/student/blogs` | Own blog posts (all statuses) |
| POST | `/student/blogs` | Create blog post |
| PATCH | `/student/blogs/{id}` | Update own blog post |
| GET | `/payments/config` | Application fee config (public) |
| GET | `/student/payments` | Own payment records |
| POST | `/student/payments/{id}/initialize` | Start Paystack checkout |
| GET | `/student/payments/verify/{reference}` | Verify a payment |
| GET | `/student/payments/{id}/receipt` | Receipt download (blob) |

## Shared normalization

### Enquiry → student-facing status

Raw fields may include nested `university {name}`, `applicationProgress` /
`application` / `applicationRecord`, or a flat `processingStatus`. Normalize to
`Enquiry` (see [types.md](./types.md)) with `universityName ← universityName ?? university.name`.

`studentFacingStatus` derivation (in order):
1. Application progress label if present (code→label map below), else
2. server `studentFacingStatus`, else
3. label map by lead-status code: `NEW → 'Received — Pending Advisor Review'`,
   `CONTACTED → 'Advisor Contacted'`, `FOLLOW_UP → 'Follow-up Active'`,
   `QUALIFIED → 'Qualified for Application Support'`,
   `TRANSFERRED → 'In Application Review'`, `UNQUALIFIED → 'Not Proceeding'`,
   `CLOSED → 'Closed'`, else the raw code.

Application status codes → labels (13): `HANDOVER_ACCEPTED, INITIAL_CONSULTATION,
DOCUMENTS_REQUESTED, DOCUMENTS_RECEIVED, APPLICATION_PREPARATION,
APPLICATION_SUBMITTED, AWAITING_UNIVERSITY_DECISION, OFFER_RECEIVED,
ADDITIONAL_REQUIREMENTS_PENDING, VISA_GUIDANCE, ADMISSION_COMPLETED,
NOT_PROCEEDING, CLOSED` → the corresponding title-case labels
(`Handover Accepted`, …, `Closed`). Unknown codes pass through as-is.

Defaults: `leadStatus` defaults `'NEW'`, `source` defaults `'TALK_TO_CONSULTANT'`,
`registrationStatus` defaults `'Registered'`, `consentGiven` defaults `true`.

### Application progress (student-visible)

```ts
{ processingStatus: string,          // label, never the raw code when known
  updatedAt: string,
  ownerAdminName: string | null,     // ← ownerAdminName ?? ownerAdmin.name
  notes: string | null,              // ← studentVisibleNote ?? notes  (NEVER internal notes)
  importantDates: { label: string; date: string }[] }
```

`importantDates` may arrive as an array or as a `{ label: date }` object — accept both.
Progress is `null` when absent/no status. **Internal notes must never be
requested or rendered on student surfaces** — only `studentVisibleNote`.

### Activities (chat thread)

Fields normalized with fallbacks (`adminName ← adminName ?? admin.name`,
attachment entries without `url` dropped, `type` defaults `'NOTE'`, `isInternal`
defaults `false`) and **sorted ascending by `createdAt`** (oldest first; new
messages at the bottom). The student API is expected to exclude internal
activities — if any arrive with `isInternal: true`, do not render them as
student-visible messages.

### Payments (`normalizePaymentRecord`)

Accepts flat and nested shapes: ids/names/emails also from `student {}` /
`enquiry {}`; `amount` coerced to number (default 0); `currency` default
`'NGN'`; `status` default `'PENDING'`; `authorizationUrl` also from
`authorization_url`, `accessCode` also from `access_code`.
Paid check: status (uppercased) in `PAID, SUCCESS, SUCCEEDED, COMPLETED, VERIFIED`.

## GET /student/dashboard

Response `data` may contain any of `summary`, `enquiries | recentEnquiries`,
`appointments | upcomingAppointments`, `blogs | recentBlogs`,
`notifications | unreadNotifications`. Web returns:

```ts
{ summary: { totalEnquiries, upcomingAppointments, submittedBlogs, unreadNotifications },
  enquiries, appointments, blogs, notifications }
```

Summary fields fall back to counts derived from the lists (upcoming =
appointments not `CANCELLED`). Appointments are normalized (below); blogs and
notifications pass through (see [types.md](./types.md)).

## GET /student/profile · PATCH /student/profile

`GET` response `data` is either `{ user?, profile? }` or a flat `User` with an
embedded `profile`. Normalize to `{ user?: User, profile?: StudentProfile }`.

`PATCH` body: any of `{ educationLevel, studyInterest, preferredDestinations
(string[]), name, phone }`. Returns the same normalized shape; then refetch
profile + dashboard. (For name/phone/password on the account itself see
`PATCH /auth/profile` in [notificationsApi.md](./notificationsApi.md).)

## GET /student/enquiries

Response `data`: `RawStudentEnquiry[]` → normalized `Enquiry[]` (no pagination).

## GET /student/enquiries/{id}

Response `data` is either wrapped
`{ enquiry, activities?, applicationProgress?|application?|applicationRecord?, payment? }`
or the enquiry object itself (with `activities`/`updates` and progress/payment nested on it).
Web returns:

```ts
{ enquiry: Enquiry,
  activities: LeadActivity[],          // ascending by createdAt
  applicationProgress: StudentApplicationProgress | null,
  payment: StudentPayment | null }
```

## POST /student/enquiries/{id}/follow-ups

Body: `{ message: string, attachments?: ActivityAttachment[] }`
(`attachments` omitted when empty; attachments must already be uploaded —
see [uploadsApi.md](./uploadsApi.md)). Response `data`: the created
`LeadActivity` (`type: STUDENT_FOLLOWUP`). Refetch the enquiry detail afterwards.

## Appointments

- `GET /student/appointments/slots?date=YYYY-MM-DD` (defaults to tomorrow,
  UTC ISO date). `data` may be `RawSlot[]`, `{ slots }`, or
  `{ slotsByDate: { [date]: RawSlot[] } }`; a slot is a string or
  `{ iso? | scheduledAt? | startTime?, available? }`.
  Normalized result: `{ iso: string, available: boolean }[]` (string slots are
  always available; empty-ISO entries dropped).
- `GET /student/appointments` → normalized `Appointment[]` (array in `data`).
  Normalization fills student/admin names & contact from nested `student` /
  `admin` / `assignedRep` objects; defaults: `type 'Initial Consultation'`,
  `status 'PENDING'`, `notes ''`.
- `POST /student/appointments` body:
  `{ scheduledAt: string (ISO), type: Appointment['type'],
     locationType: 'VIRTUAL' | 'PHYSICAL', notes: string }`.
  Response: normalized `Appointment`. Refetch appointments, slots, dashboard.
- `PATCH /student/appointments/{id}/cancel` — no body; returns normalized appointment.
- `PATCH /student/appointments/{id}/reschedule-response` — body
  `{ decision: 'ACCEPT' | 'REJECT', reason?: string (trimmed, omitted when empty) }`;
  returns normalized appointment.
  (Reschedules are proposed by reps via CRM appointment updates; the student
  only accepts/rejects here.)

## Blogs

- `GET /student/blogs` → `BlogPost[]` (own posts, any status incl. `DRAFT`/`PENDING_REVIEW`/`REJECTED`).
- `POST /student/blogs` body:
  `{ title, content, excerpt, category, images: string[], coverImage?: string }`
  (URLs trimmed/filtered; `coverImage` omitted when blank). The web's
  `submitForReview` flag is **not sent** — status is server-controlled
  (new student posts start as drafts/pending per server rules).
- `PATCH /student/blogs/{id}` — partial fields as above; blank `coverImage`
  is sent as omitted, `images` trimmed/filtered when provided.

## Payments

- `GET /payments/config` (no auth needed) → `PaymentConfig`:
  `{ enabled, amount (number), currency ('NGN' default), description
     (default 'FESHIA Application Processing Fee'), publicKeyConfigured (bool),
     publicKey: string | null }`.
- `GET /student/payments` → `StudentPayment[]`; `data` may be an array,
  `{ items }`, or `{ payments }`.
- `POST /student/payments/{id}/initialize` — body `{}`.
  Response (`data`) normalized to
  `{ reference: string, authorizationUrl: string | null,
     accessCode: string | null, publicKey: string | null }`
  (fields also read from nested `payment`, and snake_case variants).
  Checkout: prefer inline Paystack resume with `accessCode`; fall back to
  redirecting to `authorizationUrl`. Then verify (below).
- `GET /student/payments/verify/{reference}` (URL-encoded) → normalized
  `StudentPayment`. Also call this on app resume when the return deeplink
  carries `?reference=` or `?trxref=`. Refetch payments/enquiries/dashboard.
- `GET /student/payments/{id}/receipt` — authenticated **blob** download
  (PDF; HTML if the server sends HTML). Save/share via native file APIs;
  suggest filename `feshia-receipt-{reference}.{pdf|html}`.
