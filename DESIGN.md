---
name: FESHIA
description: Calm, ink-anchored admissions discovery system with crisp hairline surfaces and restrained magenta action signals.
colors:
  obsidian-ink: "#141419"
  feshia-magenta: "#ED268F"
  soft-rose: "#FDF2F8"
  berry-plum: "#831843"
  alabaster-canvas: "#FAF9FB"
  pure-white: "#FFFFFF"
  lilac-mist: "#F4F1F5"
  slate-mauve: "#64616D"
  hairline-lilac: "#ECE7EE"
  input-mauve: "#DCD4E0"
  crimson-destructive: "#DC2626"
  emerald-success: "#059669"
  emerald-tint: "#ECFDF5"
  emerald-border: "#A7F3D0"
  amber-warning: "#B45309"
  amber-tint: "#FFFBEB"
  amber-border: "#FDE68A"
  cobalt-info: "#1D4ED8"
  cobalt-tint: "#EFF6FF"
  cobalt-border: "#BFDBFE"
typography:
  display:
    fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
    fontSize: "26px"
    fontWeight: 800
    lineHeight: 1.23
    letterSpacing: "-0.4px"
  headline:
    fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
    fontSize: "18px"
    fontWeight: 800
    lineHeight: 1.33
    letterSpacing: "0px"
  title:
    fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
    fontSize: "17px"
    fontWeight: 700
    lineHeight: 1.29
    letterSpacing: "0px"
  body:
    fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.43
    letterSpacing: "0px"
  label:
    fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
    fontSize: "13.5px"
    fontWeight: 700
    lineHeight: 1.33
    letterSpacing: "0px"
rounded:
  sm: "6px"
  md: "8px"
  lg: "12px"
  xl: "16px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
  xxl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.obsidian-ink}"
    textColor: "{colors.pure-white}"
    typography: "{typography.label}"
    rounded: "14px"
    padding: "12px 18px"
    height: "48px"
  button-accent:
    backgroundColor: "{colors.feshia-magenta}"
    textColor: "{colors.pure-white}"
    typography: "{typography.label}"
    rounded: "14px"
    padding: "12px 18px"
    height: "48px"
  button-secondary:
    backgroundColor: "{colors.soft-rose}"
    textColor: "{colors.berry-plum}"
    typography: "{typography.label}"
    rounded: "14px"
    padding: "12px 18px"
    height: "48px"
  button-outline:
    backgroundColor: "{colors.pure-white}"
    textColor: "{colors.obsidian-ink}"
    typography: "{typography.label}"
    rounded: "14px"
    padding: "12px 18px"
    height: "48px"
  badge-secondary:
    backgroundColor: "{colors.soft-rose}"
    textColor: "{colors.berry-plum}"
    typography: "{typography.label}"
    rounded: "{rounded.full}"
    padding: "4px 10px"
  card-default:
    backgroundColor: "{colors.pure-white}"
    textColor: "{colors.obsidian-ink}"
    rounded: "18px"
    padding: "18px"
  input-default:
    backgroundColor: "{colors.pure-white}"
    textColor: "{colors.obsidian-ink}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "10px 12px"
  search-bar:
    backgroundColor: "{colors.pure-white}"
    textColor: "{colors.obsidian-ink}"
    typography: "{typography.body}"
    rounded: "{rounded.xl}"
    padding: "4px 5px 4px 14px"
    height: "54px"
  card-destination:
    backgroundColor: "{colors.pure-white}"
    textColor: "{colors.obsidian-ink}"
    rounded: "{rounded.xl}"
    width: "156px"
  nav-tab-bar:
    backgroundColor: "{colors.pure-white}"
    textColor: "{colors.slate-mauve}"
    height: "64px"
---

# Design System: FESHIA

## Overview

**Creative North Star: "The Trusted Admissions Desk"**

FESHIA is a calm, high-clarity international admissions companion built for prospective students comparing universities, tuition, and visa pathways across six study destinations. The visual system pairs a cool alabaster canvas with crisp white cards separated by 1px hairline lilac borders, anchoring every screen in high-legibility dark ink so institutional facts stay effortless to scan on mobile.

Rather than relying on dark marketing banners, drop shadows, or decorative chrome, depth comes from quiet tonal layering and deliberate spatial rhythm. A single vibrant magenta accent signals primary conversion actions, AI discovery triggers, and active navigation state, while soft rose tints carry secondary consultant and assistant affordances without competing for attention.

**Key Characteristics:**
- Cool alabaster canvas (`#FAF9FB`) paired with crisp white card surfaces (`#FFFFFF`) and 1px hairline borders (`#ECE7EE`).
- Deep obsidian ink (`#141419`) for primary typography, dark action buttons, and brand mark framing.
- Restrained magenta accent (`#ED268F`) reserved for primary CTAs, AI triggers, active tabs, and focus rings.
- Flat, shadow-free elevation built on tonal surface shifts and adaptive `44pt` iOS / `48dp` Android touch targets.

## Colors

A cool neutral grayscale anchored by obsidian ink, punctuated by a single magenta brand accent, a soft rose secondary pair, and semantic status tokens for admissions workflows.

### Primary
- **Obsidian Ink** (`#141419`): Primary foreground typography, card headings, brand mark backdrop, and default dark primary buttons (`colors.primary`, `colors.foreground`).
- **FESHIA Magenta** (`#ED268F`): Brand accent reserved for high-intent actions (`Know More`, `AI` search trigger), section action links, active bottom-tab tint, and input focus rings (`colors.accent`, `colors.ring`).

### Secondary
- **Soft Rose** (`#FDF2F8`): Tinted container fill for secondary buttons, the header `AI Chat` pill, empty-state icon wells, and the advisor support banner (`colors.secondary`).
- **Berry Plum** (`#831843`): High-contrast dark rose ink used for labels and supporting copy inside Soft Rose containers (`colors.secondaryForeground`).

### Tertiary
- **Crimson Destructive** (`#DC2626`): Destructive action fills and error badge states (`colors.destructive`).
- **Emerald Success** (`#059669`), **Emerald Tint** (`#ECFDF5`), **Emerald Border** (`#A7F3D0`): Verification and positive status badges (`colors.success`, `colors.successBg`, `colors.successBorder`).
- **Amber Warning** (`#B45309`), **Amber Tint** (`#FFFBEB`), **Amber Border** (`#FDE68A`): Caution indicators and pending status badges (`colors.warning`, `colors.warningBg`, `colors.warningBorder`).
- **Cobalt Info** (`#1D4ED8`), **Cobalt Tint** (`#EFF6FF`), **Cobalt Border** (`#BFDBFE`): Informational status tokens in `tokens.ts` (`colors.info`, `colors.infoBg`, `colors.infoBorder`).

### Neutral
- **Alabaster Canvas** (`#FAF9FB`): Default screen background across root stack and all five bottom tabs (`colors.background`).
- **Pure White** (`#FFFFFF`): Elevated card fill, text inputs, bottom tab bar surface, and inverse text on dark ink or crimson (`colors.card`, `colors.primaryForeground`).
- **Lilac Mist** (`#F4F1F5`): Soft neutral fill for destination image placeholders while remote media loads and default soft chips (`colors.muted`).
- **Slate Mauve** (`#64616D`): Secondary descriptions, location metadata, inactive tab icons, and input placeholder text (`colors.mutedForeground`).
- **Hairline Lilac** (`#ECE7EE`): 1px structural borders on cards, outline buttons, and tab bar top dividers (`colors.border`).
- **Input Mauve** (`#DCD4E0`): 1px resting stroke on text inputs, textareas, and the unified search bar (`colors.input`).

### Named Rules
**The Magenta Signal Rule.** FESHIA Magenta (`#ED268F`) is reserved strictly for primary conversion buttons, AI triggers, active navigation indicators, and focus states so interactive paths stand out immediately against the neutral canvas.

**The Paired Rose Rule.** When using Soft Rose (`#FDF2F8`) as a secondary surface fill, pair its foreground text with Berry Plum (`#831843`) or Obsidian Ink (`#141419`) rather than mid-tone magenta to preserve strong text legibility.

## Typography

**Display Font:** Platform system sans-serif (`system-ui`, `-apple-system`, San Francisco on iOS, Roboto on Android)
**Body Font:** Platform system sans-serif (`system-ui`, `-apple-system`, San Francisco on iOS, Roboto on Android)

**Character:** Direct, native, and utilitarian—relying on tight weight contrast (`700`–`800` headings against `400`–`500` metadata) and compact line heights so university names, tuition lines, and destination tags read cleanly across iOS and Android without custom font latency.

### Hierarchy
- **Display** (`800` ExtraBold, `26px`, `32px` line-height / `1.23`, `-0.4px` tracking): Primary screen hero heading (`Find your university` in `HomeHero`).
- **Headline** (`800` ExtraBold, `18px`, `24px` line-height / `1.33`): Major section headings (`Study Destinations`, `Featured Universities`).
- **Title** (`700` Bold, `16.5px`–`17px`, `22px` line-height / `1.29`): University card titles, standard `CardTitle`, advisor banner title (`15px`), and destination rail names (`14.5px`).
- **Body** (`400` Regular, `13px`–`14.5px`, `18.5px`–`20px` line-height / `1.43`): Hero subtitle (`14px`), card descriptions (`13.5px`), programme/tuition previews (`13px`), and input text (`14px`–`14.5px`).
- **Label** (`600`–`700` SemiBold/Bold, `11px`–`15px`): Button labels (`13.5px`–`16px`, weight `700`), section action links (`13.5px`, weight `700`), badges (`11.5px`, weight `600`), bottom tab labels (`11px`, weight `600`), and brand subtitle (`11px`, weight `500`).

### Named Rules
**The Dynamic Scaling Ceiling Rule.** Root `HeroUINativeProvider` caps text scaling at `maxFontSizeMultiplier: 2`; flex layouts, multiline wrapping, and `numberOfLines` guards must tolerate up to 2x system font size without clipping controls or overlapping adjacent metadata.

## Layout

FESHIA uses a single-column vertical scroll layout on portrait phones with `20px` horizontal screen padding, `12px` top inset padding, `32px` bottom scroll breathing room, and `22px` vertical rhythm between major content sections (`src/app/(tabs)/index.tsx`). Within each section, headers sit `12px` above card stacks or rails, and stacked cards maintain a `12px` gap.

Horizontal density is introduced only in the `StudyDestinationsRail` (`HomeSections.tsx`), which scrolls `156px`-wide destination cards horizontally with a `12px` gap and no scroll indicator. Screen edges respect `SafeAreaView` insets (`edges={['top']}` on Home, plus `Math.max(insets.bottom, 8)` on the bottom tab bar). Interactive controls enforce an adaptive minimum touch target of `44px` on iOS and `48px` on Android.

## Elevation & Depth

This system uses **no drop shadows** (`shadowOpacity`, `shadowRadius`, and Android `elevation` are omitted across `Card`, `Button`, `Input`, and the tab bar). Depth and containment are communicated purely through flat tonal layering and crisp 1px borders:

- **Base layer:** Alabaster Canvas (`#FAF9FB`) grounds the viewport.
- **Raised layer:** Pure White (`#FFFFFF`) cards, inputs, and the bottom tab bar sit flush on the canvas, bounded by `1px` Hairline Lilac (`#ECE7EE`) or Input Mauve (`#DCD4E0`) strokes.
- **Highlighted callout layer:** Soft Rose (`#FDF2F8`) separates supportive blocks like the advisor card and empty-state icon wells from standard white university cards.
- **Interaction state:** Pressable rows and pills signal press feedback via subtle opacity reduction (`0.85`) rather than shadow lift.

### Named Rules
**The Flat Tonal Layering Rule.** Do not add drop shadows or Android elevation to rest or hover states; distinguish containers strictly through `#FAF9FB` / `#FFFFFF` / `#FDF2F8` surface contrast and 1px hairline borders.

## Shapes

FESHIA uses a soft, disciplined rounded-rectangle language defined in `src/theme/tokens.ts` (`sm: 6px`, `md: 8px`, `lg: 12px`, `xl: 16px`, `full: 9999px`):

- **Full pills (`9999px`):** `Badge` chips, the header `AI Chat` pill, and icon clear buttons.
- **Large rounded containers (`16px` `radii.xl`):** Unified search bar container and `StudyDestinationsRail` cards (`overflow: hidden` clips top `92px` cover images cleanly to the upper corners).
- **Medium rounded triggers (`12px` `radii.lg`):** Embedded `AI` search trigger button, advisor icon frame (`40px` square), and `BrandLogo` mark (`40px` square, `8px` in compact mode).
- **Standard field radius (`8px` `radii.md`):** `Input` and `TextArea` fields (matching `global.css` `--radius: 0.5rem`).
- **Component-specific legacy radii:** `Button` uses `14px` and `Card` / `EmptyState` use `18px` directly in component stylesheets rather than `tokens.ts` `radii` steps.

## Components

Every primitive wraps `heroui-native` with FESHIA token overrides in `src/components/ui/` and enforces accessible labels and single-line label protection where appropriate.

### Buttons
Tactile, full-pill-adjacent rounded buttons built in `src/components/ui/Button.tsx` with `700`-weight centered labels and an `8px` icon-to-label gap.
- **Shape:** Smoothly rounded corners (`14px` radius), `1px` solid border on filled and outline variants.
- **Primary (`variant="primary"`):** Obsidian Ink (`#141419`) background and border with Pure White (`#FFFFFF`) text; default `md` size is `48px` min-height with `12px 18px` padding (`sm`: `40px` min-height, `9px 14px` padding—pair with `44px`/`48px` `touchBtn` override on tappable surfaces; `lg`: `54px` min-height, `14px 22px` padding).
- **Accent (`variant="accent"`):** FESHIA Magenta (`#ED268F`) background and border with Pure White (`#FFFFFF`) text; reserved for primary conversion CTAs such as `Know More` and `Ask AI Search`.
- **Secondary (`variant="secondary"`):** Soft Rose (`#FDF2F8`) background with Berry Plum (`#831843`) text.
- **Outline (`variant="outline"`):** Pure White (`#FFFFFF`) background, `1px` Hairline Lilac (`#ECE7EE`) border, Obsidian Ink (`#141419`) text.
- **Ghost (`variant="ghost"`):** Transparent surface with Obsidian Ink (`#141419`) text.
- **Hover / Focus / Press:** Inherits `heroui-native` press feedback; custom `Pressable` pills use `0.85` opacity on press.

### Chips
Compact pill indicators (`src/components/ui/Badge.tsx`) wrapping HeroUI `Chip` at `size="sm"`.
- **Style:** Full pill radius (`9999px`), `4px 10px` padding, `11.5px` weight `600` single-line label (`numberOfLines={1}`).
- **Variants:** `default` (soft `#F4F1F5` neutral), `secondary` / `accent` / `info` (mapped to HeroUI soft accent tint with Berry Plum / magenta family), `outline` (tertiary bordered), plus `success`, `warning`, and `destructive` soft semantic variants.

### Cards / Containers
Structured white containers (`src/components/ui/Card.tsx`) for university listings and support callouts.
- **Corner Style:** Softly rounded (`18px` radius in `Card.tsx`; `16px` `radii.xl` on `StudyDestinationsRail` cards).
- **Background:** Pure White (`#FFFFFF`) by default; Soft Rose (`#FDF2F8`) on `AdvisorSupportCard`.
- **Shadow Strategy:** None (`0` elevation; flat bordered containment).
- **Border:** `1px solid` Hairline Lilac (`#ECE7EE`).
- **Internal Padding:** `18px` horizontal, `18px` top / `8px` bottom on `CardHeader`, and `6px` top / `18px` bottom on `CardContent` (`16px` vertical padding and `10px` internal stack gap on Home university cards).

### Inputs / Fields
Clean white form fields (`src/components/ui/Input.tsx`) and the composite Home discovery bar (`src/app/(tabs)/_components/HomeHero.tsx`).
- **Style:** Pure White (`#FFFFFF`) fill, `1px` Input Mauve (`#DCD4E0`) border, `8px` (`radii.md`) radius on `Input` / `TextArea`, `14px` Obsidian Ink (`#141419`) text, and Slate Mauve (`#64616D`) placeholder text. `TextArea` enforces `88px` min-height.
- **Focus:** FESHIA Magenta (`#ED268F`) focus token via `global.css` `--focus`.
- **Unified Search & AI Bar (`HomeHero`):** `54px` min-height pill-rounded container (`16px` `radii.xl` radius) housing a leading `18px` `Search` icon, `14.5px` text input (`44px`/`48px` tap height), conditional clear icon button, and an embedded `AI` trigger (`58px` min-width, `44px`/`48px` tap height, `12px` `radii.lg` radius, FESHIA Magenta `#ED268F` fill).

### Navigation
Persistent 5-tab bottom bar (`src/app/(tabs)/_layout.tsx`) plus section-level header links (`HomeSections.tsx`).
- **Bottom Tab Bar:** Pure White (`#FFFFFF`) background with a `1px` Hairline Lilac (`#ECE7EE`) top border, `56px` base height plus bottom safe-area inset (`Math.max(insets.bottom, 8)` = `64px` minimum), `6px` top padding, and `tabBarHideOnKeyboard: true`.
- **Tabs & Icons:** Five destinations (`Home`, `Universities`, `AI Search`, `Explore`, `Portal`) paired with `lucide-react-native` outline icons (`Home`, `GraduationCap`, `Sparkles`, `Compass`, `UserCircle2`) and `11px` weight `600` labels.
- **Active / Inactive States:** Active tab tint uses FESHIA Magenta (`#ED268F`); inactive tint uses Slate Mauve (`#64616D`).
- **Section Header Action Links:** Right-aligned `13.5px` weight `700` FESHIA Magenta (`#ED268F`) label with a `14px` `ArrowRight` icon and `44px`/`48px` minimum tap height.

## Do's and Don'ts

### Do:
- **Do** reserve FESHIA Magenta (`#ED268F`) for primary conversion CTAs, AI entry points, active tab indicators, and focus rings so signal stays unmistakable.
- **Do** separate cards, inputs, and bars from the Alabaster Canvas (`#FAF9FB`) using Pure White (`#FFFFFF`) fills and 1px Hairline Lilac (`#ECE7EE`) or Input Mauve (`#DCD4E0`) borders.
- **Do** enforce the platform adaptive tap-target floor (`44px` on iOS, `48px` on Android) on every button, search trigger, clear icon, and section link, overriding `Button` `size="sm"` (`40px`) when needed.
- **Do** pair Soft Rose (`#FDF2F8`) surfaces with Berry Plum (`#831843`) or Obsidian Ink (`#141419`) text for reliable legibility.
- **Do** verify layout resilience at `maxFontSizeMultiplier: 2` using flexible wrapping and `numberOfLines` constraints.

### Don't:
- **Don't** add drop shadows or Android elevation to cards, buttons, or navigation bars—preserve the flat tonal system.
- **Don't** place small normal-weight or sub-`18.67px` bold Pure White (`#FFFFFF`) text on FESHIA Magenta (`#ED268F`) for new text-heavy badges or body copy (the incumbent pair measures ~3.95:1, below WCAG AA 4.5:1 for normal text).
- **Don't** hardcode raw hex borders or fills outside `src/theme/tokens.ts` and `global.css` (such as inline `#FBCFE8` borders).
- **Don't** crowd primary discovery screens with uppercase eyebrows/kickers or dark marketing banners that push search and destinations below the fold.
