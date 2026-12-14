# Implementation Plan & Progress Tracker

Step-by-step plan for implementing the FESHIA mobile app against the API
contracts documented in this folder. Work through the sections **in order**;
each section lists its scope (endpoint doc to follow), a task checklist, and
the acceptance criteria that define "completely done".

## Commit rule (read first)

> **One commit per completed section/flow — committed only when that
> section is completely done.**

1. Implement exactly one section (or one flow inside a section) at a time.
2. A section counts as done only when **every acceptance criterion** below
   passes. Partial work may be committed as WIP, but do **not** tick its
   boxes or mark it done.
3. When a section/flow is completely done, in the same commit:
   - tick its checkboxes in this file,
   - set its row in the [Progress table](#progress) to `Done`, add the date,
   - include the code for that section only (no half-finished next section).
4. Commit message template:

   ```
   feat(mobile): complete <section name>

   <one or two lines: what was implemented>
   Tracked in mobile_docs/implementation.md (<section id>)
   ```

   Example: `feat(mobile): complete student enquiry chat`
5. Never bundle two sections into one completion commit, and never mark a
   section done in a commit that doesn't contain its finished code.
   (If the mobile app lives in its own repo, these commits happen there;
   this file is updated in lockstep in whichever repo holds the code.)

## Cross-cutting definition of done (applies to every section)

- [ ] Types ported from [types.ts](./types.ts) (no ad-hoc `any` payloads).
- [ ] Response envelope unwrapped; pagination `meta` handled with fallbacks
      (see [client.md](./client.md)).
- [ ] Error `message` extracted and shown (array messages joined with `", "`).
- [ ] Server field variants normalized where the web client does
      (nested `admin`/`student`/`university` objects, snake_case fallbacks,
      key-variant maps) — see the domain doc for its normalizer.
- [ ] Loading / empty / error / offline states implemented.
- [ ] Mutations invalidate/refetch the affected list + detail queries
      (each domain doc lists the web app's invalidations to mirror).
- [ ] Verified against the live API with a test account of the correct role
      (team test accounts are provided outside this repo — never hard-code
      credentials in code, docs, or commits).
- [ ] No staff-only field (`isInternal`, application `internalNotes`,
      invitation `token`) is rendered on student-facing surfaces.

## Progress

| # | Section / flow | Doc | Status | Commit | Date |
| --- | --- | --- | --- | --- | --- |
| 1 | Foundation & types | [client.md](./client.md), [types.md](./types.md) | ☐ Not started | — | — |
| 2 | HTTP client, tokens & refresh | [client.md](./client.md) | ☐ Not started | — | — |
| 3 | Auth flows & role routing | [authApi.md](./authApi.md) | ☐ Not started | — | — |
| 4 | Public catalogue & content | [publicApi.md](./publicApi.md) | ☐ Not started | — | — |
| 5 | Public enquiry submission | [publicApi.md](./publicApi.md) | ☐ Not started | — | — |
| 6 | AI deep search & chat | [publicApi.md](./publicApi.md) | ☐ Not started | — | — |
| 7 | Uploads (signed Cloudinary) | [uploadsApi.md](./uploadsApi.md) | ☐ Not started | — | — |
| 8 | Notifications & account profile | [notificationsApi.md](./notificationsApi.md) | ☐ Not started | — | — |
| 9 | Student dashboard & profile | [studentApi.md](./studentApi.md) | ☐ Not started | — | — |
| 10 | Student enquiries & chat | [studentApi.md](./studentApi.md) | ☐ Not started | — | — |
| 11 | Student appointments | [studentApi.md](./studentApi.md) | ☐ Not started | — | — |
| 12 | Student blogs | [studentApi.md](./studentApi.md) | ☐ Not started | — | — |
| 13 | Student payments | [studentApi.md](./studentApi.md) | ☐ Not started | — | — |
| 14 | CRM leads queue & stats | [crmApi.md](./crmApi.md) | ☐ Not started | — | — |
| 15 | CRM lead detail & activity chat | [crmApi.md](./crmApi.md) | ☐ Not started | — | — |
| 16 | CRM appointments & availability | [crmApi.md](./crmApi.md) | ☐ Not started | — | — |
| 17 | Application Admin | [applicationsApi.md](./applicationsApi.md) | ☐ Not started | — | — |
| 18 | Article Admin CMS | [cmsApi.md](./cmsApi.md) | ☐ Not started | — | — |
| 19 | Super Admin & payments admin | [adminApi.md](./adminApi.md) | ☐ Not started | — | — |
| 20 | Cross-role QA pass | all | ☐ Not started | — | — |

---

## 1. Foundation & types

- [ ] App scaffold (navigation, theming) with config for the API base URL
      (`https://feshia-api.onrender.com/api/v1`, env-overridable).
- [ ] Port `types.ts` from this folder unchanged; layer per-module types
      (auth/uploads/reports response shapes) beside their modules.
- ✅ Done when: project builds with the types in place and base URL resolves
  from config (no hard-coded copy of the URL in screens).

## 2. HTTP client, tokens & refresh

Follow [client.md](./client.md):

- [ ] Secure token storage (access/refresh/current user).
- [ ] Request interceptor adds `Authorization: Bearer …` when absent.
- [ ] `401` → single-flight `POST /auth/refresh`, queue + retry-once;
      auth endpoints excluded; failure clears session and routes to login.
- [ ] `unwrapEnvelope`, `extractPaginationMeta` (with fallbacks),
      `extract_message`, network/server-unavailable detection.
- ✅ Done when: an expired-token request transparently refreshes and
  retries; a dead refresh token lands on the login screen with storage cleared.

## 3. Auth flows & role routing

Follow [authApi.md](./authApi.md):

- [ ] Login → store tokens → cache user → route by role
      (`REGISTERED_STUDENT→student`, … `SUPER_ADMIN→admin`).
- [ ] Session restore via `GET /auth/me` (401/403 → clear storage).
- [ ] Logout always clears local session (even if the call fails).
- [ ] Forgot/reset password (token may arrive via deeplink `?token=` —
      prefill and hide manual token entry in that case), verify-email,
      change-password (patch cached user / clear `mustChangePassword`).
- [ ] Invitation flow: validate token (4xx → inline `valid:false` reason),
      register-invited (send `name`, not `fullName`; link account to enquiry).
- ✅ Done when: each role's test account lands on its home area, an expired
  invitation shows its reason inline, and invited registration auto-links
  the enquiry.

## 4. Public catalogue & content

Follow [publicApi.md](./publicApi.md) (destinations, universities, countries,
blogs, events, FAQs, CMS sections):

- [ ] Port normalizers (image fallbacks, nullable university fields,
      countries merge of featured + directory lists).
- [ ] CMS section keys translated (`home_hero ↔ hero`) and content coerced to strings.
- [ ] Missing tuition/deadlines displayed as unavailable — never fabricated.
- ✅ Done when: catalogue, filters/pagination, and content screens render
  from live data with no blank images or fabricated fields.

## 5. Public enquiry submission

- [ ] Form → `POST /public/enquiries` with source mapping
      (`UNIVERSITY_KNOW_MORE→UNIVERSITY_PAGE`, `TALK_TO_CONSULTANT/CONTACT_US→WEBSITE`),
      `universityName` collected locally but not sent, optional fields omitted when empty.
- [ ] Success shows the returned `referenceNumber`.
- ✅ Done when: a guest submission returns a reference and appears in the
  CRM queue (verified with a rep account).

## 6. AI deep search & chat

- [ ] Deep search: send trimmed query/country/session; normalize
      `matches.*`, `answer→summary`, sources fallbacks; always render the
      disclaimer (web fallback text in the doc) and a consultant CTA.
- [ ] Chat: keep `sessionId` across turns; normalize `reply ?? response`
      and source labels.
- ✅ Done when: both flows render results with sources/disclaimer and the
  enquiry CTA pre-attaches context (`source: AI_SEARCH | AI_CHATBOT`).

## 7. Uploads (signed Cloudinary)

Follow [uploadsApi.md](./uploadsApi.md):

- [ ] `POST /uploads/signature` per file; build form exactly as documented
      (params entries + `api_key` rule, file last).
- [ ] Upload direct to Cloudinary **without** the FESHIA bearer header;
      progress + cancellation support.
- [ ] Batch: parallel per-file uploads, per-file state, first-error throws
      after all settle (partial-success callers use per-file allSettled).
- ✅ Done when: a document and an image upload return `secure_url`s usable
  as chat attachments and blog/CMS media.

## 8. Notifications & account profile

- [ ] Paginated list with `meta.unreadCount` badge (not page counting);
      normalize raw variants (`body→message`, `entityId→referenceId`, `readAt→isRead`).
- [ ] Mark one / mark all read → refetch list.
- [ ] `PATCH /auth/profile` with only-defined-fields semantics (password
      fields only when non-empty); persist returned user.
- ✅ Done when: badge counts match the server, read actions stick, and a
  profile/password update reflects in the cached current user.

## 9. Student dashboard & profile

- [ ] Dashboard summary + lists with the documented fallbacks
      (summary counts derived from lists when absent).
- [ ] Profile get/patch (both `{user, profile}` and flat shapes); refetch
      profile + dashboard after update.
- ✅ Done when: counts and lists match the web dashboard for the test student.

## 10. Student enquiries & chat

- [ ] Enquiries list; detail bundle normalization (wrapped or flat payload,
      progress found under any of `applicationProgress/application/applicationRecord`).
- [ ] `studentFacingStatus` derivation incl. the code→label map; progress
      shows `studentVisibleNote` only — never internal notes.
- [ ] Chat thread: entries ascending (newest at bottom, auto-scroll down),
      initial-enquiry de-duplication, attachments via §7, follow-up send
      keeps the draft on failure.
- [ ] Internal activities are never rendered to students.
- ✅ Done when: the test student's thread matches the web thread message-for-message.

## 11. Student appointments

- [ ] Slots for a date (default tomorrow), all three response shapes normalized.
- [ ] Book / cancel / accept-or-reject reschedule (`decision`, optional reason).
- [ ] Refetch appointments + slots + dashboard after each mutation.
- ✅ Done when: booking removes the slot, cancelling frees it, and a rep
  reschedule can be accepted/rejected end-to-end (with §16).

## 12. Student blogs

- [ ] Own-posts list (all statuses incl. rejection reason), create/edit with
      cover + gallery images via §7 (blank cover omitted, URLs trimmed).
- ✅ Done when: a submitted post appears in the Article Admin moderation queue (§18).

## 13. Student payments

- [ ] Config (`/payments/config`), own payments list (all payload shapes).
- [ ] Initialize → Paystack checkout (inline `accessCode` preferred, else
      redirect `authorizationUrl`) → verify by reference, including the
      return-deeplink auto-verify (`?reference=`/`?trxref=`).
- [ ] Receipt blob saves/shares natively (`feshia-receipt-{ref}.pdf|html`).
- [ ] Row actions menu + row-tap detail dialog parity with web
      (paid ⇒ receipt; unpaid ⇒ pay/verify; dialog tracks live status).
- ✅ Done when: test payment completes sandbox checkout, verifies, and the
  receipt downloads; unpaid rows expose Pay/Verify only.

## 14. CRM leads queue & stats

- [ ] Stats with `byStatus` fallbacks (code or label keys).
- [ ] Paginated/filterable queue with lead-status collapse mapping and
      source mapping; normalized assignee/university fields.
- ✅ Done when: counts and queue match the web CRM dashboard for the test rep.

## 15. CRM lead detail & activity chat

- [ ] Detail bundle (lead, activities incl. internal, emails, latest
      invitation, latest transfer) normalized.
- [ ] Claim ownership; status update (codes only); activity logging with
      type select (Call/Meeting/Note…) + internal toggle, attachments via §7.
- [ ] Chat thread from the rep side (student pink bubbles labelled with the
      student's name; internal entries flagged, never student-visible).
- [ ] Send email with registration link, regenerate invitation, request
      payment (default custom message), transfer (Qualified-gated, handover notes).
- ✅ Done when: claim→log→email→request-payment→transfer works against a
  test lead and the student-facing views (§10/§13) reflect them correctly.

## 16. CRM appointments & availability

- [ ] Rep appointment list/patch (status, time, admin, location, notes);
      reschedule proposals surface to the student (§11).
- [ ] Availability: weekly replace, date upserts, date delete; student
      slots refetch after every change.
- ✅ Done when: availability edits change student-visible slots immediately.

## 17. Application Admin

- [ ] Stats fallbacks; pending handovers + applications dual-fetch list.
- [ ] Accept handover (ownership transfer; rep locks out).
- [ ] Detail bundle (application/enquiry/transfer/activities); 13-stage
      code↔label mapping; `importantDates` array-or-object normalization.
- [ ] Status update (`internalNotes` staff-only vs `studentVisibleNote`),
      activity logging with attachments (§7), internal flagged in thread.
- ✅ Done when: accept → stage progression → student-visible update is
  visible in the student's enquiry (§10) and internal notes never leak.

## 18. Article Admin CMS

- [ ] Blogs CRUD + moderate (`APPROVED`/`REJECTED` + reason) — student
      submissions from §12 land here.
- [ ] Events CRUD + publish toggle; FAQs CRUD + publish toggle + reorder
      (`PATCH /cms/faqs/reorder` with the full items list).
- [ ] CMS sections CRUD with `home_hero ↔ hero` translation; public content
      caches invalidated after mutations.
- ✅ Done when: moderated/published content appears on the public screens (§4).

## 19. Super Admin & payments admin

- [ ] Users CRUD, status toggle, resend verification.
- [ ] Audit logs (role/search/page, `limit=25`, nested-actor normalization).
- [ ] Reports: merge leads/conversions/applications/sync-health, incl.
      sync-health provider normalization.
- [ ] Settings read (merged with sync-health) and update
      (`{ settings: {...} }` wrapper); university sync trigger; embedding reindex.
- [ ] Universities admin list (public endpoint), countries, featured toggle.
- [ ] Payment settings read/update; payments stats (all 9 periods, amounts
      in major units), payments list/detail, receipt download.
- ✅ Done when: admin screens match web data for the super-admin test
  account, including stats totals for `all_time` and one filtered period.

## 20. Cross-role QA pass

- [ ] Every role's test account exercised end-to-end:
      guest → enquiry → rep claim/log → qualified → payment → transfer →
      application tracking → student visibility checks (internal never leaks).
- [ ] Session expiry/refresh, offline/error states, and empty states on
      every list screen.
- [ ] No credentials, tokens, or internal fields in logs, screenshots, or commits.
- ✅ Done when: the full journey above passes on a clean install and every
  section row in the Progress table is `Done` with its commit hash recorded.
