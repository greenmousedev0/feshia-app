---
version: 1
slug: "src-app-tabs-index-tsx"
primary_target: "src/app/(tabs)/index.tsx"
related_targets: []
---

# Surface Brief: Home Tab (`src/app/(tabs)/index.tsx`)

- **Mode:** Operate
- **Platform:** adaptive (iOS + Android via Expo)
- **Audience & Job:** Prospective international students opening FESHIA to search universities, browse the 6 study destinations, or connect with AI / an advisor.
- **Scope:** `src/app/(tabs)/index.tsx`, `src/app/(tabs)/_components/HomeHero.tsx`, `src/app/(tabs)/_components/HomeSections.tsx`. Bottom tab bar (`src/app/(tabs)/_layout.tsx`) and shared UI primitives remain untouched unless extended cleanly. Events and Admissions Guides stay on the Explore tab (`/(tabs)/explore`) rather than crowding Home.

## Direction contract

- **THESIS:** Replace the tall dark marketing hero banner with an immediate discovery hub that puts university/course search and all 6 study destinations above the fold while leaving events and guides to Explore.
- **OWN-WORLD:** Established FESHIA design system (`#FAF9FB` canvas, `#FFFFFF` cards with `#ECE7EE` 1px borders, `#141419` ink primary, `#ED268F` magenta accent reserved for primary actions and active markers, `#FDF2F8` soft rose secondary), system sans typography, and adaptive 44pt/48dp touch targets.
- **STORY:** A prospective student lands on Home, searches by university/course or taps any of the 6 study destinations immediately, scans Featured Universities with real location and programme previews, and reaches AI Deep Search or Talk to a Consultant in one tap.
- **FIRST VIEWPORT:** Brand header (`BrandLogo` + 44pt-tall `AI Chat` pill), unified Search & AI bar (text input submitting directly to `/(tabs)/universities` or filtering featured universities live, plus AI Deep Search trigger), horizontal 6-Destination rail (`UK`, `USA`, `Canada`, `Germany`, `China`, `Russia`), and the `Featured Universities` heading + first card peeking above the fold; below, Featured Universities cards with programme tags + `Details` / `Know More` actions and a single quiet `Talk to a Consultant` row at the foot.
- **FORM:** Compact Discovery Hub, position 4 of 7, `seed:7daf4085b9a62ea6`.
- **FINISH:** unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
