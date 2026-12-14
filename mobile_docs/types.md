# types — shared data model

Canonical source: [`types.ts`](./types.ts) in this folder — a byte-identical
copy of `src/api/types.ts` from `feshia-web` at the time of writing.
**Copy that file into the mobile codebase as-is** (adapt only module syntax if
needed) and keep it in sync when the web types change. This page is an index;
the `.ts` file is the contract.

## Pagination

```ts
interface PaginationMeta { total: number; page: number; limit: number; totalPages: number }
interface PaginatedResult<T> { items: T[]; meta: PaginationMeta }
```

## Identity & roles

- `UserRole`: `'REGISTERED_STUDENT' | 'CUSTOMER_REP' | 'APPLICATION_ADMIN' | 'ARTICLE_ADMIN' | 'SUPER_ADMIN'`
- `UserStatus`: `'ACTIVE' | 'INACTIVE' | 'SUSPENDED'`
- `User`: `{ id, name, email, phone?, role, status?, emailVerifiedAt?, mustChangePassword?, createdAt? }`
- `StudentProfile`: `{ id, userId, educationLevel, studyInterest, preferredDestinations: string[] }`

## Catalogue

- `StudyDestination`: `{ id, country, slug, tagline, description, tuitionInfo,
  costOfLiving, educationStructure, visaGuidance, imageUrl, isPublished }`
- `University` (+ `UniversitySource`, `Programme`, `AdmissionRequirement`,
  `Scholarship`): directory record with `sources[]` provenance
  (`provider: 'Hipo' | 'Univs' | 'DEQAR' | 'Edlink'`, `sourceUrl`, `lastSyncedAt`),
  `programmes[]`, `admissionRequirements[]`, `scholarships[]`; nullable
  descriptive fields and `tuitionDisclaimer` — see [publicApi.md](./publicApi.md#universities)
  for defaults. Never fabricate tuition/deadlines.

## Enquiries & pipeline

- `EnquirySource`: `'UNIVERSITY_KNOW_MORE' | 'TALK_TO_CONSULTANT' | 'AI_SEARCH' |
  'AI_CHATBOT' | 'CONTACT_US' | 'DESTINATION_PAGE'` (web values; API mapping in [publicApi.md](./publicApi.md#post-publicenquiries))
- `LeadStatus` (labels): `'New Lead' | 'Contact Attempted' | 'Contacted' |
  'Awaiting Response' | 'Follow-up Required' | 'Interested' | 'Qualified' |
  'Transferred' | 'Not Interested' | 'Closed'` (API codes in [crmApi.md](./crmApi.md#lead-status--source-mappings))
- `RegistrationStatus`: `'Not Invited' | 'Invitation Sent' | 'Registered' | 'Invitation Expired'`
- `Enquiry`: the lead record (reference number, contact, destination/university,
  programme/study level/intake, original `message`, `source`, `leadStatus`,
  `studentFacingStatus`, `registrationStatus`, assignee, optional embedded
  `payment {id,status,amount,currency,reference}`, `createdAt`).
- `LeadActivity`: `{ id, enquiryId, adminId, adminName, studentId, type, notes,
  attachments?, isInternal, followUpAt, createdAt }`;
  `ActivityType`: `'CALL' | 'EMAIL' | 'MEETING' | 'NOTE' | 'STATUS_CHANGE' | 'STUDENT_FOLLOWUP'`;
  `ActivityAttachment`: `{ url, name, mimeType?, size? }`.
- `EmailRecord`: `{ id, enquiryId, senderId, senderName, recipientEmail,
  subject, body, deliveryStatus: 'QUEUED'|'DELIVERED'|'FAILED', sentAt }`
- `RegistrationInvitation`: `{ id, enquiryId, token, expiresAt, usedAt,
  status: 'SENT'|'USED'|'EXPIRED', createdAt }` — `token` is sensitive; only
  show it on staff surfaces that need it (CRM detail does).
- `ProspectTransfer`: `{ id, enquiryId, fromRepId, fromRepName, toAppAdminId,
  toAppAdminName, handoverNotes, status: 'PENDING'|'ACCEPTED'|'REJECTED', acceptedAt, createdAt }`
- `ApplicationProcessingStatus` (labels, 13; codes in [applicationsApi.md](./applicationsApi.md#status-mapping-13-stages))
  and `ApplicationRecord { id, enquiryId, ownerAdminId, ownerAdminName,
  processingStatus, importantDates: {label,date}[], internalNotes, updatedAt }`.

**Privacy boundary:** `LeadActivity.isInternal`, `ApplicationRecord.internalNotes`,
and invitation `token` are staff-only fields. Student-facing types/calls must
never request or render them (students get `studentVisibleNote` instead — see
[studentApi.md](./studentApi.md#application-progress-student-visible)).

## Appointments

- `AppointmentStatus`: `'PENDING' | 'CONFIRMED' | 'RESCHEDULED' | 'CANCELLED'`
- `AppointmentLocationType`: `'VIRTUAL' | 'PHYSICAL'`
- `Appointment`: participant/admin snapshot fields (flattened by normalizers),
  `scheduledAt`, `type` (`'Initial Consultation' | 'Document Review' |
  'Visa Guidance' | 'University Selection' | string`), `locationType`,
  `locationDetails`, `notes`, `rescheduleResponseNote`, `status`.
- `WeeklyAvailabilityDay { dayOfWeek: number, dayName?, isActive, timeSlots: string[], updatedAt?, isDefault? }`
- `DateAvailabilityOverride { id?, date, isClosed, timeSlots, note? }`
- `AppointmentAvailability { weeklySchedule, dateOverrides }`

## Content

- `BlogStatus`: `'DRAFT' | 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED'`
- `BlogPost { id, title, slug, content, excerpt, coverImage, images?,
  authorId, authorName, authorType: 'ADMIN'|'STUDENT', category, status,
  rejectionReason?, publishedAt }` (`publishedAt` is `string | null`).
- `FaqItem { id, question, answer, category: 'Admissions'|'Visas'|'Scholarships'|'FESHIA Platform', sortOrder, isPublished }`
- `EventItem { id, title, description, imageUrl, images?, eventDate,
  locationOrLink, isVirtual, isPublished }`
- `CmsSection { id, sectionKey, title, content: Record<string,string>, updatedBy, updatedAt }`

## Notifications, audit, sync

- `NotificationItem { id, recipientRole: UserRole|'ALL', type, title, message,
  referenceId?, isRead, createdAt }` (raw payload variants in [notificationsApi.md](./notificationsApi.md#get-notifications)).
- `AuditLog { id, actorId, actorName, actorRole, action, entityType, entityId,
  metadata: Record<string,string>, createdAt }`
- `SyncProviderStatus`: `'HEALTHY' | 'DEGRADED' | 'SUCCESS' | 'FAILED' | 'SKIPPED'`
- `SyncProviderHealthItem { provider, status, recordsCount, fetched?, upserted?,
  durationMs?, rateLimited?, error?, lastSync }`
- `SyncRecentSourceItem { id, universityId, provider, sourceUrl, lastSyncedAt }`
- `SystemSettings` (web settings shape; the live admin shape is
  `LiveAdminSettings` in [adminApi.md](./adminApi.md#settings)).

## Payments

- `PaymentStatus`: `'PENDING' | 'PAID' | 'SUCCESS' | 'FAILED' | 'CANCELLED' | string`
  (paid = `PAID/SUCCESS/SUCCEEDED/COMPLETED/VERIFIED`, case-insensitive).
- `PaymentConfig { enabled, amount, currency, description, publicKeyConfigured?, publicKey? }`
- `StudentPayment`: flat payment record with optional nested `student {}` /
  `enquiry {}` snapshots, `reference`, `authorizationUrl`, `accessCode`,
  `channel`, `gatewayResponse`, `customMessage` (advisor note), `paidAt`.
- `PaymentStatsPeriod`: `'all_time' | 'today' | 'this_week' | 'last_7_days' |
  'last_30_days' | 'this_month' | 'last_month' | 'this_year' | 'last_year'`
- `PaymentStats` + `PaymentStatsTimeseriesPoint { period, revenue, paidCount, transactions }`
  — flattened stats shape normalized in [adminApi.md](./adminApi.md#get-paymentstatsperiod).

## File-local types defined outside `types.ts`

Defined alongside their hooks (port them with their modules):
`LoginResponseData`/`VerifyEmailResult`/`InvitationValidationResult` (auth),
`NotificationsMeta`/`NotificationsPageResult`/`UpdateAccountProfileInput` (notifications),
`Upload*` family (uploads), `AdminReportsData`/`LiveAdminSettings`/`AuditLogsPageResult` (admin),
`CrmAppointmentsPageResult` (crm), `CreateEnquiryPayload`/`AiDeepSearchResult` (public),
`StudentApplicationProgress`/`RawPaymentRecord` (student),
`CmsSection` normalization helpers (cms/public).
