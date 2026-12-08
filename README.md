# FESHIA Mobile App (Expo / React Native)

Cross-platform Expo mobile app for **FESHIA** (Edufacts Consulting / Greenmouse Technologies), mirroring the domain models, RBAC workflows, and API contracts of [`Greenmouse-Experts/feshia-web`](https://github.com/Greenmouse-Experts/feshia-web).

## Tech Stack

- **Framework:** Expo SDK 58 + Expo Router (`src/app/`) with typed routes
- **Server State:** TanStack Query (`src/api/*`) sharing query keys & mock/NestJS contracts
- **Client State:** Jotai + AsyncStorage (`src/store/authStore.ts`) and Zustand (`src/store/uiStore.ts`)
- **Forms & Validation:** React Hook Form + Zod
- **Icons & Media:** `lucide-react-native` + `expo-image`

## Getting Started

```bash
bun install
cp .env.example .env
bun run typecheck
bun run start
```

- Press `a` for Android, `i` for iOS Simulator, or `w` for Web.
- Toggle `EXPO_PUBLIC_USE_MOCK_DB=false` and set `EXPO_PUBLIC_API_URL` in `.env` when connecting to the NestJS backend (`/api/v1`).

## Features & Routes

- **Public Tabs (`src/app/(tabs)/`):** Home, University Directory, AI Deep Search, Explore Hub (Destinations, Blogs, Events, FAQs), and Portal
- **Detail Views:** `universities/[id]`, `destinations/[slug]`, `blogs/[slug]`, `events/[id]`, `faqs`
- **Global Modals:** `EnquiryModal` (unauthenticated enquiry with reference number) & `AiChatbotSheet` (AI guidance + disclaimer + consultant CTA)
- **Auth:** `auth/login` (with 1-click demo RBAC accounts), `auth/register` (token-linked registration, e.g. `fsh-inv-daniel-2026`), `auth/forgot-password`
- **Role Workspaces (`src/app/workspace/`):**
  - `student/*` (`REGISTERED_STUDENT`): Linked enquiries (external-only updates), appointment booking, student blogs
  - `crm/*` (`CUSTOMER_REP`): Lead queue, status transitions, branded email + invite token composer, handover transfer
  - `applications/*` (`APPLICATION_ADMIN`): Pending handovers acceptance & 13-stage processing tracker
  - `cms/*` (`ARTICLE_ADMIN`): Blog moderation, Event & FAQ publish toggles
  - `admin/*` (`SUPER_ADMIN`): Telemetry, API sync health & manual sync, user status toggles, audit logs
