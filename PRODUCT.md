# Product

<!-- impeccable:product-schema 1 -->

## Platform

adaptive

## Users

Primary users are prospective international students (starting with Nigeria and West Africa) researching verified universities, study destinations, tuition, and visa pathways across the UK, USA, Canada, Germany, China, and Russia, submitting enquiries, and tracking active admissions.

Secondary users are FESHIA internal staff operating role-scoped workspaces: customer representatives (`CUSTOMER_REP`), application administrators (`APPLICATION_ADMIN`), content/article administrators (`ARTICLE_ADMIN`), and super administrators (`SUPER_ADMIN`).

## Product Purpose

FESHIA (Edufacts Consulting / Greenmouse Technologies) guides students from initial university and destination discovery through AI-assisted research, consultant enquiries, and a 13-stage managed admissions workflow, mirroring the domain models and NestJS API contracts (`/api/v1`) of `feshia-web`.

## Positioning

Combines a verified 6-destination university directory and AI deep search/guidance (with explicit consultant disclaimers) with human advisor handovers, branded invite-token registration, and end-to-end 13-stage application processing in one mobile app.

## Operating Context

- **Public discovery (`src/app/(tabs)/`):** Home, University Directory, AI Deep Search, Explore Hub (Destinations, Blogs, Events, FAQs), and Portal, plus global `EnquiryModal` and `AiChatbotSheet` overlays.
- **Detail views:** `universities/[id]`, `destinations/[slug]`, `blogs/[slug]`, `events/[id]`, and `faqs`.
- **Authenticated workspaces (`src/app/workspace/`):** Student portal (`student/*`), CRM lead queue (`crm/*`), 13-stage application processing (`applications/*`), CMS moderation (`cms/*`), and admin telemetry/sync (`admin/*`).
- **Offline/demo support:** Toggled via `EXPO_PUBLIC_USE_MOCK_DB` against `src/api/mockDb.ts` and 1-click demo RBAC login accounts on `auth/login`.

## Capabilities and Constraints

- Built with Expo SDK 58, Expo Router (`typedRoutes: true`), React Native, HeroUI Native, Uniwind, TanStack Query, Jotai, Zustand, React Hook Form + Zod, and `lucide-react-native` + `expo-image`.
- All existing Expo Router routes, query keys, RBAC role guards, and NestJS/mockDb API contracts must remain intact.
- AI guidance always carries clear consultant-handoff disclaimers and never fabricates verified institutional data.

## Brand Commitments

- **Name & attribution:** FESHIA — Edufacts Consulting.
- **Preserved assets:** `assets/images/icon.png`, `assets/images/feshia-wordmark.png`, `assets/images/splash-icon.png`, and adaptive icon assets in `assets/images/`.
- **Voice:** Direct, trustworthy admissions guidance without hype or unverified claims.

## Evidence on Hand

- Verified mock dataset in `src/api/mockDb.ts` covering 6 study destinations (UK, USA, Canada, Germany, China, Russia), universities with programmes and official source links, admissions blogs, events, FAQs, and 7 demo RBAC accounts.
- No external testimonials or placement percentages are confirmed in repo; future work must not invent metrics or claims.

## Product Principles

1. **One clear starting path.** Prospective students should immediately reach university discovery, destination exploration, AI search, or consultant enquiry without redundant chrome.
2. **Real data over ornament.** Surface concrete institutional facts (country, programmes, tuition/living guidance, event dates) rather than decorative badges or filler copy.
3. **Adaptive native ergonomics.** Respect iOS and Android interaction, safe-area, touch-target, and navigation conventions across portrait phones and tablets.
4. **Role clarity.** Public student discovery and staff operational workspaces stay cleanly separated with clear boundaries and truthful state handling.

## Accessibility & Inclusion

- Root `HeroUINativeProvider` caps `maxFontSizeMultiplier: 2` (`src/app/_layout.tsx`), so layouts must accommodate up to 2x dynamic text scaling without clipping or overlap.
- Interactive controls require `accessibilityLabel`, sufficient contrast, and platform-minimum touch targets (44pt iOS / 48dp Android).
