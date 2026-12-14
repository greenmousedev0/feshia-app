# publicApi — public catalogue, content, enquiries, AI

Source: `src/api/publicApi.ts`. **No authentication required** for any endpoint
here (the web sends a bearer token when signed in, but every call also works
anonymously). Responses are envelope-wrapped (`data`); paginated lists also
carry top-level `meta`.

## Endpoints

| Method | Path | Description |
| --- | --- | --- |
| GET | `/public/destinations` | All published study destinations |
| GET | `/public/destinations/{slug}` | One destination (+ its universities) |
| GET | `/public/universities?search&country&featured&page&limit` | Paginated university directory |
| GET | `/public/universities/{id}` | University detail |
| GET | `/public/countries` | Country list for filters |
| GET | `/public/blogs?page&limit&search&category` | Paginated published articles |
| GET | `/public/blogs/{slug}` | Article by slug |
| GET | `/public/events?timeframe&page&limit&search` | Paginated events |
| GET | `/public/events/{id}` | Event detail |
| GET | `/public/faqs` | Published FAQs |
| GET | `/public/cms?keys=a,b,c` | CMS sections (optionally filtered by key) |
| GET | `/public/cms/{key}` | Single CMS section |
| POST | `/public/enquiries` | Submit an enquiry (no account needed) |
| POST | `/ai/deep-search` | AI university deep search |
| POST | `/ai/chat` | AI chatbot turn |

## Destinations

`GET /public/destinations` → `StudyDestination[]`.
Normalized client-side: missing `tagline`/`imageUrl` fall back to per-country
presentation metadata for `united-kingdom, united-states, canada, germany,
china, russia` (matched by slug, then by country name), then generic defaults
(tagline `` `Explore verified university pathways in ${country}` `` and a
stock image). Mobile should apply the same fallbacks so cards never render
blank.

`GET /public/destinations/{slug}` → either a bare `StudyDestination`, or
`{ destination, universities }`. If the response has no `universities`, the web
falls back to `GET /public/universities?country={country before any " ("}&page=1&limit=24`.
Result shape: `{ destination, universities }` (both normalized).

## Universities

`GET /public/universities` — query params (all optional, omit empties):
`search` (trimmed), `country` (omit for `'ALL'`), `featured=true` (only when
true), `page` (default 1), `limit` (default 24 in web helpers).
Response: `University[]` in `data` + pagination `meta` sibling. The web's
unpaginated helpers request page 1 (`limit 24`, featured `limit 20`) and drop meta.

`GET /public/universities/{id}` → single `University`.

Normalization (`University`): nullable fields default to `null`
(`city, stateProvince, address, institutionType, website, domain, overview,
logoUrl, verificationStatus, lastVerifiedAt, tuitionDisclaimer`), `isFeatured`
coerced to boolean, and `sources`, `programmes`, `admissionRequirements`,
`scholarships` default to `[]`. **Missing tuition/deadline data must be shown
as unavailable — never fabricated** (product rule; `tuitionDisclaimer` may carry
the server's wording).

## Countries

`GET /public/countries` — `data` may be:
`Array<string | { country?, name?, count? }>` or
`{ countries?: [...], allDirectoryCountries?: [{ country|name, count }] }`.

Web normalization produces:

```ts
{ featuredCountries: string[],                                   // from the bare array / countries list
  allDirectoryCountries: { country: string, count: number }[],  // deduped, sorted A→Z, count defaults 0
  countries: string[] }                                          // featured ∪ directory names
```

## Blogs, events, FAQs

- `GET /public/blogs` — `page` (1), `limit` (12; web list helper uses 20),
  `search`, `category` (omit for `'ALL'`). `BlogPost[]` + meta.
  Normalization: `authorName` falls back to `Student Contributor` /
  `FESHIA Editorial` by `authorType`; `coverImage` falls back to `images[0]`,
  then a stock image; `images` filtered to non-empty strings.
- `GET /public/blogs/{slug}` → single `BlogPost` (same normalization).
- `GET /public/events` — `timeframe` (`'upcoming'` default | `'past'` | `'all'`),
  `page`, `limit` (12), `search`. `EventItem[]` + meta.
  Normalization: `imageUrl ← imageUrl || images[0] || stock image`,
  `isVirtual` boolean, `isPublished` defaults `true`.
- `GET /public/events/{id}` → single `EventItem`.
- `GET /public/faqs` → `FaqItem[]` (no pagination; render in returned/`sortOrder` order server-side).

## CMS sections

- `GET /public/cms` with optional `?keys=key1,key2` (comma-joined).
  `data` shapes tolerated: `RawCmsSection[]`, `{ sections: [...] }`, or a
  **map** keyed by section key whose values may be a section object, a raw
  content object, or a plain string (string → `content: { body }`).
- `GET /public/cms/{key}` → single section.
- Key mapping: use `home_hero` in the app; the API key is `hero`
  (`home_hero ↔ hero` translation required both ways).
- Normalization: `content` values coerced to strings (`null → ''`);
  missing `title` falls back to a title map (`home_hero: Home Hero Banner`,
  `about_us: About Us Page`, `contact_info: Official Contact Information`,
  `our_story`, `what_we_do`, `our_mission`, `our_vision`), then the raw key;
  `updatedBy` defaults `'Article Admin'`, `updatedAt` defaults `''` (public)
  — see [types.md](./types.md) `CmsSection`.

## POST /public/enquiries

No auth. Body:

```ts
{ fullName, email, phone, countryCode, destinationCountry,
  universityId?: string,            // omit when null
  programmeInterest, studyLevel,
  intake?: string,                  // omit when null
  message, source, consentGiven }
```

`universityName` is collected by the web UI but **not sent**. `source` mapping
(web value → API value):

| Web | API |
| --- | --- |
| `UNIVERSITY_KNOW_MORE` | `UNIVERSITY_PAGE` |
| `TALK_TO_CONSULTANT`, `CONTACT_US` | `WEBSITE` |
| `DESTINATION_PAGE`, `AI_SEARCH`, `AI_CHATBOT` | unchanged |

Response (`data`): `{ id: string, referenceNumber: string }` — show the
reference to the user. The enquiry enters the Customer Rep queue; there is no
duplicate-account check on submit.

## POST /ai/deep-search

Body: `{ query: string (trimmed), country?: string, sessionId?: string }`
(`country` omitted for `'ALL'`).

Raw response (`data`) is loosely shaped; normalize to:

```ts
{ sessionId?, searchMode?, summary: string,       // from `answer` ?? `summary` ?? ''
  disclaimer: string, cta?: {...} | string | null,
  universities: University[], destinations: StudyDestination[],
  programmes: { id, courseName, level?, tuition?, universityId? }[],
  sources: { title, url, retrievedAt }[] }
```

- Universities/destinations/programmes come from `matches.*` if present, else
  top-level `universities` (destinations/programmes only under `matches`).
- `sources[]` fields fall back: `title ?? url ?? 'FESHIA Source'`,
  `url ?? '/destinations'`, `retrievedAt ?? lastSyncedAt ?? now`.
- If `disclaimer` is absent use:
  *"FESHIA AI responses are generated from approved educational sources for informational research only and do not guarantee university admission or visa approval."*
  Always display a disclaimer, link sources, and include a “Talk to a
  Consultant” CTA (lead conversion) — never present AI output as a guarantee.

## POST /ai/chat

Body: `{ message: string, sessionId?: string }`.
Response (`data`): `{ reply?: string, response?: string, sessionId?: string,
sources?: { title?|label?, url }[] }` → normalized
`{ reply: reply ?? response ?? '', sessionId, sources?: { label, url }[] }`
(`label ← label ?? title ?? url`). Keep the returned `sessionId` and send it
back on follow-up turns.
