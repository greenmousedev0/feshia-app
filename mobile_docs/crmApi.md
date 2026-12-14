# crmApi — Customer Rep (leads, activities, appointments)

Source: `src/api/crmApi.ts`. **Auth required**; role `CUSTOMER_REP`
(super admins also pass the web route guard). Envelope-wrapped responses.

| Method | Path | Description |
| --- | --- | --- |
| GET | `/crm/stats` | Lead pipeline counts |
| GET | `/crm/leads?search&status&source&page&limit` | Paginated lead queue |
| GET | `/crm/leads/{id}` | Lead detail bundle |
| PATCH | `/crm/leads/{id}` | Update lead status |
| POST | `/crm/leads/{id}/claim` | Claim ownership |
| POST | `/crm/leads/{id}/activities` | Log call/email/meeting/note activity |
| POST | `/crm/leads/{id}/send-email` | Send branded email (+ registration link) |
| POST | `/crm/leads/{id}/invitations/regenerate` | New single-use registration invitation |
| POST | `/crm/leads/{id}/request-payment` | Issue payment request to student |
| POST | `/crm/leads/{id}/transfer` | Transfer qualified lead to Application Admin |
| GET | `/crm/application-admins` | Application admins (handover picker) |
| GET | `/crm/appointments?page&limit&search&status` | Rep appointments (paginated) |
| PATCH | `/crm/appointments/{id}` | Update appointment (status/time/admin/notes) |
| GET | `/crm/appointments/availability` | Weekly schedule + date overrides |
| PUT | `/crm/appointments/availability/weekly` | Replace weekly availability |
| PUT | `/crm/appointments/availability/dates` | Upsert date overrides |
| DELETE | `/crm/appointments/availability/dates/{date}` | Delete a date override |

## Lead status & source mappings

API codes ← web labels (send codes; display labels):

| API code | Label(s) |
| --- | --- |
| `NEW` | New Lead |
| `CONTACTED` | Contact Attempted, Contacted |
| `FOLLOW_UP` | Awaiting Response, Follow-up Required, Interested |
| `QUALIFIED` | Qualified |
| `TRANSFERRED` | Transferred, Transferred to Application Admin |
| `UNQUALIFIED` | Not Interested |
| `CLOSED` | Closed |

Unknown codes pass through unchanged. Note the lossy collapse above — do not
try to round-trip `Contact Attempted` distinctly.

Lead `source` filter mapping: `UNIVERSITY_KNOW_MORE → UNIVERSITY_PAGE`,
`TALK_TO_CONSULTANT → WEBSITE`, `CONTACT_US → WEBSITE`; `'ALL'`/empty omits the filter.

Lead normalization: `universityName ← universityName ?? university.name`;
`assignedRepId/Name` also from nested `assignedRep {}`; `isClaimed` defaults
to whether an assignee exists; `leadStatus` converted code → label.

## GET /crm/stats

`data` may contain `total | totalLeads`, `newLeads`, `contacted`, `qualified`,
`transferred`, `registered | registeredStudents`, and/or `byStatus` keyed by
code or label. Normalized return:

```ts
{ total, newLeads, contacted, qualified, transferred, registered }
```

Fallbacks: `newLeads ← byStatus.NEW | byStatus['New Lead']`;
`contacted ← CONTACTED + CONTACT_ATTEMPTED + FOLLOW_UP + AWAITING_RESPONSE`;
`transferred ← TRANSFERRED | Transferred | 'Transferred to Application Admin'`.

## GET /crm/leads

Query: `search` (trimmed), `status`/`source` (mapped, omitted when `'ALL'`),
`page` (1), `limit` (20). Response: `Enquiry[]` in `data` + top-level `meta`
→ `{ items, meta }` (see [client.md](./client.md) for meta fallbacks).

## GET /crm/leads/{id}

`data` is an envelope object (or the lead itself):

```ts
{ lead?, activities?: RawLeadActivity[], emails?: RawEmailRecord[],
  invitation?, invitations?: RegistrationInvitation[],
  transfer?, transfers?: ProspectTransfer[] }
```

Normalized return: `{ lead, activities, emails, invitation, transfer }` where

- `activities`: `adminName ← adminName ?? admin.name` (includes **internal**
  activities with `isInternal` — staff-only data; never forward to student UI).
- `emails`: `senderName ← senderName ?? sender.name ?? 'Advisor'`.
- `invitation`: `invitation ?? latest invitations[] by createdAt`.
- `transfer`: `transfer ?? latest transfers[]`, with
  `fromRepName`/`toAppAdminName` filled from nested `fromRep`/`toAppAdmin`
  (defaults `'Customer Rep'` / `'Application Admin'`).

## Lead mutations

- `POST /crm/leads/{id}/claim` — no body. Returns normalized lead.
  On error the web still invalidates the CRM cache (another rep may have claimed it).
- `PATCH /crm/leads/{id}` — body `{ leadStatus: <API code> }` (labels are
  converted; `adminId`/`adminName` accepted by the web signature but **not sent**).
  Returns normalized lead.
- `POST /crm/leads/{id}/activities` — body:
  ```ts
  { type: ActivityType, notes: string, isInternal: boolean,
    followUpAt?: string, attachments?: ActivityAttachment[] }
  ```
  `attachments` omitted when empty; upload files first (see [uploadsApi.md](./uploadsApi.md)).
  Returns the created `LeadActivity`. `adminId`/`adminName` are accepted by the
  web signature but **not sent** (server derives them from the token).
  Refetch lead detail after logging.
- `POST /crm/leads/{id}/send-email` — body
  `{ subject: string, body: string, includeRegistrationLink: true }`
  (always `true` in the web client; the server injects the single-use
  registration link into the branded email). `senderId`/`senderName` are not sent.
- `POST /crm/leads/{id}/invitations/regenerate` — no body; creates a new
  single-use, expiring invitation token for the enquiry. Refetch lead detail
  (`invitation.token` is shown to reps for sharing).
- `POST /crm/leads/{id}/request-payment` — body `{ customMessage: string }`
  (web default: *"Please complete your application processing fee so we can
  transfer your file to an Application Admin."* when blank). Creates/updates
  the student's payment invoice. Refetch lead + student caches.
- `POST /crm/leads/{id}/transfer` — body
  `{ toAppAdminId: string, handoverNotes: string }` (`fromRepId/Name` not sent).
  Only `QUALIFIED` leads may be transferred (UI gate; server enforces too).
  Returns `ProspectTransfer`. Ownership moves only when the Application Admin
  accepts — the rep keeps read access until then; after acceptance the lead
  becomes `Transferred` and rep editing locks.

## GET /crm/application-admins

Response `data`: partial users → normalized `User[]`
(`role` defaults `'APPLICATION_ADMIN'`, `status` defaults `'ACTIVE'`).

## Appointments (rep side)

- `GET /crm/appointments` — `page`, `limit` (20), `search`, `status`
  (omit `'ALL'`). `data`: `Appointment[]`; `meta` from the top-level sibling
  (falls back to single-page meta). Appointments normalized as in
  [studentApi.md](./studentApi.md#appointments) (nested student/admin fallbacks).
- `PATCH /crm/appointments/{id}` — partial body, only provided fields sent:
  `{ status?, scheduledAt?, adminId?, locationDetails? (trimmed, omitted when
     blank), notes? }`. Returns normalized `Appointment`.
  **Rescheduling:** changing `scheduledAt`/`locationDetails` here is how a rep
  proposes a new time; the student then accepts/rejects via
  `PATCH /student/appointments/{id}/reschedule-response`.
- Availability:
  - `GET /crm/appointments/availability` →
    `{ weeklySchedule: WeeklyAvailabilityDay[], dateOverrides: DateAvailabilityOverride[] }`
    (missing arrays default `[]`).
  - `PUT /crm/appointments/availability/weekly` — body
    `{ days: [{ dayOfWeek: number, isActive: boolean, timeSlots: string[] }] }` (full replace).
  - `PUT /crm/appointments/availability/dates` — body
    `{ dates: [{ date: string, isClosed: boolean, timeSlots: string[], note?: string }] }` (upsert).
  - `DELETE /crm/appointments/availability/dates/{date}` — date URL-encoded.
  After any availability change, refetch availability **and** student slots.

## Implementation notes

- After claim/status/activity/payment/transfer mutations the web invalidates
  the whole `['crm']` cache (and `['applications']`/`['student']` on transfer
  and payment request). Mobile: refetch lead list + detail and related views.
- `isInternal: true` activities and `internalNotes` are staff-only. They may
  appear in CRM responses; they must never be sent to student-facing surfaces.
