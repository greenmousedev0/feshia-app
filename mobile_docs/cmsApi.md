# cmsApi — Article Admin content management

Source: `src/api/cmsApi.ts`. **Auth required**; role `ARTICLE_ADMIN`
(super admins also pass the web guard). Envelope-wrapped responses.
All list endpoints return bare arrays in `data` (no server pagination in the
web client — fetch all and filter locally).

| Method | Path | Description |
| --- | --- | --- |
| GET | `/cms/blogs` | All blogs (any status) |
| POST | `/cms/blogs` | Create blog |
| PATCH | `/cms/blogs/{id}` | Update blog |
| PATCH | `/cms/blogs/{id}/moderate` | Approve / reject (student submissions) |
| DELETE | `/cms/blogs/{id}` | Delete blog |
| GET | `/cms/events` | All events |
| POST | `/cms/events` | Create event |
| PATCH | `/cms/events/{id}` | Update event (incl. publish toggle) |
| DELETE | `/cms/events/{id}` | Delete event |
| GET | `/cms/faqs` | All FAQs |
| POST | `/cms/faqs` | Create FAQ |
| PATCH | `/cms/faqs/{id}` | Update FAQ (incl. publish toggle) |
| DELETE | `/cms/faqs/{id}` | Delete FAQ |
| PATCH | `/cms/faqs/reorder` | Reorder FAQs |
| GET | `/cms/sections` | All CMS sections |
| GET | `/cms/sections/{key}` | One CMS section |
| PATCH | `/cms/sections/{key}` | Update section content |
| POST | `/cms/sections` | Create/upsert section |

Media handling for blogs/events: `coverImage`/`imageUrl` are sent only when
non-blank (trimmed); `images` (when provided) is trimmed and filtered to
non-empty URLs. Upload files first via [uploadsApi.md](./uploadsApi.md) and
send the resulting URLs. After any CMS mutation the web invalidates both the
`['cms', …]` queries and the matching `['public', …]` queries — mobile should
do the equivalent for its content caches.

## Blogs

- `GET /cms/blogs` → `BlogPost[]` (includes `DRAFT`, `PENDING_REVIEW`,
  `REJECTED` with `rejectionReason`).
- `POST /cms/blogs` body:
  `{ title, content, excerpt, category, status, coverImage?, images? }`
  (`status` is a `BlogStatus`). `authorId`/`authorName` args are **not sent**.
  Returns the created `BlogPost`.
- `PATCH /cms/blogs/{id}` — partial update; same media rules. Returns `BlogPost`.
- `PATCH /cms/blogs/{id}/moderate` — body
  `{ decision: 'APPROVED' | 'REJECTED', rejectionReason?: string }` (sent as-is,
  may be `undefined` → omitted by JSON serialization). Returns `BlogPost`.
  This is the student-submission moderation action.
- `DELETE /cms/blogs/{id}` — response `data` opaque.

## Events

- `GET /cms/events` → `EventItem[]` (published and unpublished).
- `POST /cms/events` body:
  `{ title, description, eventDate, locationOrLink, isVirtual, isPublished,
     imageUrl?, images? }`. Returns `EventItem`.
- `PATCH /cms/events/{id}` — partial update with the same fields; publish
  toggling is just `PATCH` with `{ isPublished }`. Returns `EventItem`.
- `DELETE /cms/events/{id}` — response `data` opaque.

## FAQs

- `GET /cms/faqs` → `FaqItem[]`.
- `POST /cms/faqs` — body is the full FAQ; `sortOrder` defaults to `1` when omitted.
- `PATCH /cms/faqs/{id}` — partial `{ question?, answer?, category?, sortOrder?, isPublished? }`.
- `DELETE /cms/faqs/{id}` — response `data` opaque.
- `PATCH /cms/faqs/reorder` — body `{ items: [{ id: string, sortOrder: number }] }`.
  Send the complete reordered list after a drag-reorder.
  **Route order matters:** call `/cms/faqs/reorder` (PATCH) — never
  `/cms/faqs/{id}` with id `reorder`.

## CMS sections

Keys: the app-facing key for the home hero is `home_hero`; the API key is
`hero`. Translate both ways on every section call (all other keys pass through).

- `GET /cms/sections` → `CmsSection[]` (normalized, below).
- `GET /cms/sections/{apiKey}` → single normalized `CmsSection`.
- `PATCH /cms/sections/{apiKey}` — body `{ content: Record<string, string> }`
  (`updatedBy` arg is **not sent**). Returns normalized section.
- `POST /cms/sections` — body `{ sectionKey: <apiKey>, content }` (upsert).
  Returns normalized section.

Section normalization: `sectionKey` mapped `hero → home_hero`; every
`content` value stringified (`null → ''`); `title` falls back to
`SECTION_TITLE_MAP` (`home_hero: Home Hero Banner`, `about_us: About Us Page`,
`contact_info: Official Contact Information`, `our_story: Our Story`,
`what_we_do: What We Do`, `our_mission: Our Mission`, `our_vision: Our Vision`)
then the key itself; `updatedBy` defaults `'Article Admin'`;
`updatedAt` defaults to now (ISO).
