# CapiTalk UI Rebrand — Option C Editorial & Retention System

*   **Author:** July Franz Claridad
*   **Status:** Approved
*   **Date:** 2026-11-30

--------------------------------------------------------------------------------

## Overview

This document specifies the complete UI rebrand of **CapiTalk**, Capitol University's anonymous student chat and campus wall platform. It replaces the current Gumroad-style neo-brutalist visual system (`2px` black outlines, hard offset drop shadows, `Poppins` typography, rectangular sticky bars) with the warm cream-paper aesthetic from [DESIGN.md](../../DESIGN.md) under the **Option C** dual-theme split-accent architecture:

1.  **Light-mode editorial base:** `#f5f1e4` Cream Paper canvas, `#ffffff` elevated surfaces (`50px` outer card/pill radii, zero box-shadows), single-family `Inter` (`400`/`500`), `#f5e211` Sunshine Pop closing footer band, and flat paper-cut SVG character scenes.
2.  **Split accent ownership:** `#8ed462` Fresh Grass anchors global shell chrome and campus walls ([components/Navbar.tsx](../../components/Navbar.tsx), [app/page.tsx](../../app/page.tsx), [components/FreedomWall.tsx](../../components/FreedomWall.tsx), [components/MusicWall.tsx](../../components/MusicWall.tsx)); `#701a31` Capitol University maroon stays scoped to CU identity marks (`CoinMascot`, `public/logo.svg`, college badges) and the default chat theme inside [components/ThemeModal.tsx](../../components/ThemeModal.tsx).
3.  **Dual-theme & chat customization:** Global `.dark, [data-theme="dark"]` (`themeMode`) uses warm charcoal-ink equivalents synced cleanly before first paint, and per-room `CHAT_THEMES` remain selectable with tonal hairline borders rather than `#000000` outlines.
4.  **Retention-first hierarchy & dead-code pruning (`/ponytail`):** Above-the-fold entry points (`Start Matching`, `1-on-1 Chat`, `Freedom Wall`, `Music Wall`, `Loudspeaker`, daily streak, live online count) stay visible without scrolling past filler; shared overlay/time primitives reduce per-file class drift; unused WebGL components, orphaned audio/block files, unused imports, and screenshot assets are removed.

## The Problem

CapiTalk's UI currently mixes competing styles, dead code, and dark-mode gaps:

1.  **Visual clutter from neo-brutalist outlines and hard shadows:** Across [app/globals.css](../../app/globals.css) and components (`btn-gumroad-primary`, `.gumroad-card`, `border-2 border-black`, `shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]`, `public/logo.svg` drop shadow), thick black strokes and hard offsets dominate every button, card, badge, and dialog.
2.  **Conflicting CSS tokens and incomplete `.dark` coverage:** [app/globals.css](../../app/globals.css) defines `@layer base` `--background: #fbf9f5` (`L43`) and then overrides it to white `oklch(1 0 0)` via an unlayered shadcn `:root` block (`L333`), loads `Poppins` `300–800`, and duplicates styling inline across hand-rolled modals (`MidtermSzn.tsx`, `StreakModal.tsx`, `CampusGamesModal.tsx`, `BlockUserModal.tsx`, `FeedbackModal.tsx`, `ReportModal.tsx`, `ReportNoteModal.tsx`), leaving light-only boxes inside dark mode.
3.  **Missing first-fold editorial anchor & unpruned dead UI files:** [app/page.tsx](../../app/page.tsx) lacks a primary display `<h1>`, embeds raw Facebook preview screenshots (`fb-cover-banner.png`, `fb-page-preview.png`), and retains 13 unused imports/helpers; [components/Navbar.tsx](../../components/Navbar.tsx) carries 240 lines of orphaned `showMenuDrawer` JSX; six unimported component files (`BlockedUsersModal.tsx`, `CustomAudioPlayer.tsx`, `Prism.tsx`, `Silk.tsx`, `Silk.jsx`, `WebThreads.tsx`) bloat the UI directory.

## Goals

*   **Visual rebrand to [DESIGN.md](../../DESIGN.md) Option C:** Standardize light surfaces on `--surface-canvas` (`#f5f1e4`), `--surface-card` (`#ffffff`), and `--surface-sandstone` (`#e0dbce`) paired with warm dark equivalents (`#161714`, `#1f201c`, `#282924`), zero hard box-shadows, hairline structural separation (`--border-hairline`), and split accents (`#8ed462` global chrome vs. `#701a31` CU marks/default chat).
*   **Strict `Inter` `400`/`500` typography:** Switch [app/layout.tsx](../../app/layout.tsx) and [app/globals.css](../../app/globals.css) from `Poppins` to `Inter` (`["400", "500"]`) and migrate `font-semibold`/`font-bold`/`font-extrabold`/`font-black` across migrated files to `font-medium` / `font-normal` to prevent browser faux-bold synthesis.
*   **Floating pill nav & wired drawer:** Convert [components/Navbar.tsx](../../components/Navbar.tsx) into a floating `#ffffff` / `--surface-card` `50px` pill bar (`< 12%` vh) with a `~40px` `#8ed462` circular menu button wired to a consolidated drawer (`Edit Profile`, `Blocked Users`, `Terms`, `Privacy`, `Facebook Page` on desktop; full quick links kept accessible on `< md`), plus a floating pill bottom bar on mobile.
*   **High-retention first fold & paper-cut illustrations:** Pair crisp 3-word `Inter` `500` hero copy (`"Talk across colleges."`) directly above the fold with the ghost `Start Matching` pill CTA (`#2ba0ff` circle affordance) and 3 quick-jump cards, followed by flat inline SVG art (`PaperCutArt.tsx`) and a full-bleed `#f5e211` Sunshine Pop closing footer band.
*   **Pre-paint dark/light sync & unified modals:** Eliminate theme flash via Next.js `Viewport.colorScheme` plus a blocking pre-paint theme script in [app/layout.tsx](../../app/layout.tsx), and extract a compact shared overlay shell (`ModalShell.tsx`) + `formatRelativeTime` helper so all modals inherit light/dark/Escape/backdrop behavior uniformly.
*   **Dead-code removal (`/ponytail`):** Delete six unimported component files (`BlockedUsersModal.tsx`, `CustomAudioPlayer.tsx`, `Prism.tsx`, `Silk.tsx`, `Silk.jsx`, `WebThreads.tsx`), two orphaned landing screenshots (`fb-cover-banner.png`, `fb-page-preview.png`), `ogl`/`@react-three/fiber` npm deps, dead `app/page.tsx` imports, and unused shadcn CSS tokens.

## Non-Goals

*   Modifying backend API routes (`app/api/**`), Firestore schemas/rules/indexes, Zustand store contracts (`lib/store/useChatStore.ts`), or WebSocket server logic (`server/ws-server.js`).
*   Removing Dark Mode (`themeMode`), `ThemeModal` room themes, `DotLottieReact` active feedback assets (`12` files / `14` `.lottie` animations), or `FloatingLines.jsx` + `three` in `ChatRoom.tsx` `isAdminRoom` (retained non-destructively as active easter-egg feature).
*   Modifying disabled `components/KeptConnectionsPage.tsx` (1,449 lines; currently redirected unconditionally to `'landing'` in `app/page.tsx:111-115`) or its notification suppression in `Navbar.tsx`.
*   Installing new external UI component libraries, CSS-in-JS engines, or test frameworks; `eslint.config.mjs` ESM repair is out of scope.

## Open Questions

None open. All design, token, contrast, layout, and cleanup questions are resolved below.

## Critical User Journeys (CUJs)

### CUJ 1: First-Screen Landing to Live Matchmaking
*   **Given**: A Capitol University student loads `/` in light (`#f5f1e4`) or dark (`#161714`) mode past the Terms gate.
*   **When**: The first screen paints on `360px` mobile or `1280px` desktop.
*   **Then**: Blocking script prevents theme flash; floating pill [components/Navbar.tsx](../../components/Navbar.tsx) sits cleanly on canvas with a `1px` `--border-hairline`; hero displays `"Talk across colleges."`, ghost `Start Matching` pill CTA (`#2ba0ff` circle dot), and 3 white quick-jump cards (`20px` radius on mobile `< sm` `grid-cols-3` to avoid circle clipping; `50px` / `28px` on `sm+`) completely above the fold before `HeroPaperCutScene` art.

### CUJ 2: Freedom Wall & Music Wall Discovery and Posting
*   **Given**: A student opens `freedom_wall`, `music_wall`, `midterm_szn`, `add_note`, or `dedicate_song`.
*   **When**: They switch tabs/filters, click `Load more notes`, play audio previews, vote on polls, or post/comment.
*   **Then**: Cream-to-white cards (`#8ed462` chrome pills with `#2c2e2a` ink, `#701a31` CU badges, `20px` nested threads, `10px` tags) render identically in Light and `.dark` modes across all sub-views (including empty states, dropdown menus, lightboxes, and `PostNotePage` Sent overlay).

### CUJ 3: Active 1-on-1 Chat with Theme Continuity
*   **Given**: Two matched students enter `ChatRoom.tsx`.
*   **When**: They chat, swipe to reply (`replyTo`), play `CampusGamesModal` (`redgreenflag`, etc.), or switch room palettes in `ThemeModal.tsx` alongside site-wide Dark Mode.
*   **Then**: `CHAT_THEMES` (`#701a31` default preserved) uses tonal hairlines instead of `#000000` borders; `ChatRoom` skips light `chatFeedBg` overrides when `isDarkMode` is true; `replyTo` sits cleanly outside the input pill (`20px` composer container on active reply); game result cards render with flat surface fills (zero gradients/black shadows); `isAdminRoom` preserves `FloatingLines.jsx` cleanly.

### CUJ 4: Retention Overlays, Safety Modals & On-Demand Navigation Drawer
*   **Given**: A user opens Streak celebrations, Loudspeaker booking/live bar, Notifications, Menu Drawer, or any safety/admin view (`BlockUserModal`, `ReportModal`, `ReportNoteModal`, `DeleteNoteModal`, `FeedbackModal`, `PrivacyPolicy`, `TermsOfConduct`, `BannedScreen`, `AdminDashboard`).
*   **When**: They inspect alerts, press `Escape`, or tap backdrop overlays.
*   **Then**: Every dialog shares the unified cream/dark `ModalShell` (`20px` radius, hairline border, `Escape`/backdrop close), semantic status/danger contrast (`>= 4.5:1`), and `<details>` native FAQ disclosures in `PrivacyPolicy.tsx`.

--------------------------------------------------------------------------------

## Technical Plan (Architecture)

### Component & Token Data Flow

Presentation updates stay strictly inside `app/layout.tsx`, `app/globals.css`, `app/page.tsx`, `public/logo.svg`, one utility helper, two new UI modules (`PaperCutArt.tsx`, `ModalShell.tsx`), and active components (leaving `lib/store/*`, `app/api/*`, `server/*`, `FloatingLines.*`, and disabled `KeptConnectionsPage.tsx` untouched):

```text
app/layout.tsx (Inter 400/500, Viewport.colorScheme='light dark', pre-paint localStorage script)
        │
        ▼
app/globals.css (Single unified :root / .dark, [data-theme="dark"] token cascade + @theme font)
   ├── Surfaces:  --surface-canvas (#f5f1e4 / #161714), --surface-card (#ffffff / #1f201c),
   │              --surface-sandstone (#e0dbce / #282924)
   ├── Ink:       --text-ink (#2c2e2a / #f5f1e4), --text-muted (#5b5d59 / #b5b5ae)
   ├── Accents:   --accent-grass (#8ed462), --accent-maroon-fill (#701a31),
   │              --accent-maroon-ink (#701a31 / #f095ab), --color-sky-pop (#2ba0ff),
   │              --color-coral-pop (#ff705d), --color-sunshine-pop (#f5e211)
   ├── Semantic:  --color-success-ink (#166534 / #86efac), --color-danger-ink (#b42318 / #fca5a5),
   │              --color-danger-fill (#b42318), --color-warning-fill (#f5e211)
   └── Radii:     --radius-pill (50px), --radius-art (63.75px), --radius-sheet (20px), --radius-chip (10px)
        │
        ├──► Shared Primitives: components/ModalShell.tsx, components/PaperCutArt.tsx,
        │                       lib/utils/formatRelativeTime.ts, lib/utils.ts (cn)
        ├──► Global Chrome:     components/Navbar.tsx (floating pill + #8ed462 menu toggle + mobile pill)
        └──► Views & Chat:      Landing (app/page.tsx) · Walls · Matchmaking · ChatRoom · Modals · Admin
```

### 1. Typography, Unified CSS Tokens, Pre-Paint Theme & Contrast (`app/layout.tsx`, `app/globals.css`)

*   **Next.js 16 Layout & Pre-Paint Theme (`app/layout.tsx`):**
    *   Replace `Poppins` with `Inter` (`weight: ["400", "500"]`, `variable: "--font-inter"`, `display: "swap"`).
    *   Export Next.js 16 `export const viewport: Viewport = { colorScheme: 'light dark' }` (instead of deprecated metadata key).
    *   Render a tiny blocking `<script>` inside `<head>` that reads `localStorage.getItem('capitalk_theme')` (falling back to `'capitalk-storage'` JSON `state.themeMode`) and toggles `.dark` + `data-theme` on `document.documentElement` before first paint, eliminating white/dark FOUC.
    *   Update `<html>` className (`poppins.variable` -> `inter.variable`) and `<body>` (`bg-[var(--surface-canvas)] text-[var(--text-ink)] selection:bg-[#8ed462] selection:text-[#2c2e2a]`).
*   **Single Token Layer (`app/globals.css`):**
    *   Remove unused shadcn `:root`/`.dark` tokens (`--sidebar-*`, `--chart-*`, white `oklch(1 0 0)` override at `L333-400`) and integrate `--background`, `--foreground`, `--border`, `--ring` directly with our unified `:root` and `.dark, [data-theme="dark"]` blocks so `body { @apply bg-background text-foreground; }` resolves to `#f5f1e4`/`#161714` and `#2c2e2a`/`#f5f1e4`.
    *   Update `@theme` and `html`/`body` rules (`L6-9, L72, L78`) from `--font-poppins` to `var(--font-inter), 'Inter'`. Expose semantic tokens in `@theme inline` without overriding Tailwind's built-in `--radius-full` (`9999px`) or `--radius-2xl`, keeping custom radii under `--radius-pill` (`50px`), `--radius-art` (`63.75px`), `--radius-sheet` (`20px`), and `--radius-chip` (`10px`).
    *   Preserve `::view-transition-*` (`L11-22`) and the `<640px` `font-size: 16px !important` iOS focus-zoom rule (`L280-288`).
    *   Fix all color contrast splits:
        *   Split CU Maroon into `--accent-maroon-fill: #701a31` (always pairs with `#ffffff` ink in light and dark) and `--accent-maroon-ink` (`#701a31` on light / `#f095ab` on dark `#161714`–`#282924` surfaces, `>= 4.5:1`).
        *   Enforce `#2c2e2a` dark ink on `#8ed462`, `#f5e211`, `#2ba0ff`, and `#ff705d` interactive surfaces (`>= 4.5:1`); never place `#ffffff` text on those light/bright hues.
        *   Define semantic state tokens (`--color-success-ink`, `--color-success-bg`, `--color-danger-ink: #b42318 / #fca5a5`, `--color-danger-fill: #b42318` with white text, `--color-danger-border: #b42318 / #ef4444`, `--color-warning-bg: #f5e211` with `#2c2e2a` ink) rather than misusing decorative `#ff705d` for errors/bans (`DESIGN.md` L147).
        *   Use `--text-muted` (`#5b5d59` light / `#b5b5ae` dark, `>= 4.5:1`) for small body copy, reserving `--color-stone-gray: #80827f` for non-text hairlines and large display elements; on `#f5e211` Sunshine Pop footer links, use `#2c2e2a` for both text and underline (`>= 10:1`).
    *   Define clean reusable classes in `app/globals.css`: `.surface-card` (`border-radius: var(--radius-pill)`, `--surface-card`, `border: 1px solid var(--border-hairline)` in light/dark + `1px solid CanvasText` in `@media (forced-colors: active)`), `.surface-sheet` (`border-radius: var(--radius-sheet)`), `.btn-pill-ghost`, `.btn-pill-coral` (`#ff705d` + `#2c2e2a`), `.btn-pill-grass` (`#8ed462` + `#2c2e2a`), `.btn-pill-maroon` (`#701a31` + `#ffffff`), and responsive `.display-hero` (`clamp(48px, 9.5vw, 132px)`, `line-height: 0.95`, `letter-spacing: -0.06em`, weight `500`), `.tracking-heading` (`-2.12px`), `.tracking-heading-lg` (`-4.86px`). Maintain temporary aliases for `.gumroad-*` during Phases 1–5, deleting all legacy `.gumroad-*` and `.bg-coin-pink` classes in Phase 6.

### 2. Shared Primitives & Navigation Consolidation (`components/ModalShell.tsx`, `components/PaperCutArt.tsx`, `lib/utils/formatRelativeTime.ts`, `components/Navbar.tsx`)

*   **`components/ModalShell.tsx`:** Lightweight accessible overlay wrapper (`fixed inset-0 z-50`, `Escape` key handler, backdrop dismiss, `surface-sheet` `20px` panel with hairline border and `--surface-card` / `--text-ink`, optional max-width & scrollable slot) reused by `BlockUserModal`, `DeleteNoteModal`, `FeedbackModal`, `ReportModal`, `ReportNoteModal`, `ThemeModal`, `LoudspeakerModal`, `CampusGamesModal`, `Navbar` notifications popover, and `Navbar` menu drawer — keeping modal behavior consistent across light and dark modes (`#1f201c`).
*   **`components/PaperCutArt.tsx`:** Exports `{ HeroPaperCutScene, CommunityPaperCutScene, FacebookIcon }` (`className?: string` props, explicit responsive SVG `viewBox`, max-height clamps `max-h-[220px] sm:max-h-[280px]`, `stroke="currentColor"` with `--text-ink` parent text color so outlines adapt cleanly in light and dark modes, flat geometric student characters in `#8ed462`, `#2ba0ff`, `#ff705d`, `#f5e211`, `#ffffff`, and small `#701a31` CU emblem detail). Consolidates the duplicated `FacebookIcon` across `app/page.tsx`, `Navbar.tsx`, and `PrivacyPolicy.tsx`.
*   **`lib/utils/formatRelativeTime.ts`:** Consolidates the duplicate `formatRelativeTime` helper shared across `Navbar.tsx`, `FreedomWall.tsx`, and `MidtermSzn.tsx`.
*   **Floating Pill Nav (`components/Navbar.tsx`):**
    *   Header (`< 12%` vh, centered `max-w-[1200px]` floating pill, `--radius-pill` `50px`, `--surface-card` + `1px solid var(--border-hairline)` so sticky pill never blends invisibly into white cards below).
    *   Desktop breakpoint discipline (`md` `768px+` clean single row without wrapping): Logo + `CapiTalk` wordmark (`hidden sm:block`), compact Live Online pill (`#8ed462` dot), Daily Streak pill (`hidden md:inline-flex`), compact links (`15px` `Inter` `500` in `--text-ink`: `Wall`, `Music`, `Loudspeaker`; remove `Blocked` button and `Home` text clutter from desktop top row since logo links home and `Blocked` moves to menu drawer), Notification Bell button (`hidden md:inline-flex`), Dark/Light toggle, `Join` ghost pill / compact active user chip (`hidden lg:inline-flex` -> change to `hidden sm:inline-flex` with `max-w-[90px]` truncate so `768–1023px` tablet users still see their profile), and circular `~40px` `#8ed462` Menu Toggle button (`#2c2e2a` Menu icon) on all viewports (`md` & mobile `< md`).
    *   Menu Drawer (`ModalShell` slide-right drawer): Trim redundant items already in the main nav (`Wall`, `Music`, `Loudspeaker`) on desktop while retaining quick navigation on `< md`, focusing on utility & safety links (`Edit Profile`, `Blocked Users` with count badge, `Terms and Conditions`, `Privacy & Data Policy`, `Official Facebook Page`).
    *   Mobile Fixed Bottom Dock (`md:hidden`): Floating rounded pill (`50px` radius, `mx-3 mb-[max(0.5rem,env(safe-area-inset-bottom))]`, `--surface-card`, `1px` `--border-hairline`), compact 6 icons (`Home`, `Match`, `Wall`, `Music`, `Loudspeaker`, `Bell`), while Menu Toggle sits cleanly in the compact top pill next to Streak & Theme Toggle.

### 3. Landing Page Architecture (`app/page.tsx`)

*   **First-Fold Hero Copy & Hierarchy:**
    *   Headline `<h1>` (short 3-word copy so `132px` desktop display stays `1–2` lines above fold): `"Talk across colleges."` using `.display-hero`, paired with concise subheadline (`17–18px` `Inter` `400`, `--text-muted`): `"Anonymous 1-on-1 chat, confessions, and song dedications built for Capitol University students."`
    *   Directly below subheadline inside the initial viewport: ghost `Start Matching` pill CTA (`50px` radius, `--surface-card`, `1px` `--border-hairline`, `#2c2e2a`/`--text-ink` text, embedded `#2ba0ff` `28px` circle containing `#2c2e2a` arrow icon) + quiet inline underlined link (`Privacy & Data Guarantee`) replacing the cluttered micro-note block.
    *   Three quick-jump triggers right under CTA (`grid-cols-3` on `sm:` and above; compact 3-column with `--radius-sheet` `20px` on `< sm` so `360px` mobile cards never collapse into circles): `#ffffff` / `--surface-card` fill, `--border-hairline`, flat geometric accent dots (`#8ed462` on `1-on-1 Chat`, `#f5e211` on `Freedom Wall`, `#ff705d` on `Music Wall`) with `#2c2e2a` glyphs (`#701a31` CU note count tint on light).
    *   `HeroPaperCutScene` spans cleanly across the lower hero edge (`max-h-[220px] sm:max-h-[260px]`) bleeding into the next cream canvas section (`py-14 sm:py-20` responsive `DESIGN.md` rhythm).
*   **Lower Sections & Footer:**
    *   `#features`: 3 white `50px` cards (`p-6 sm:p-8`) on `#f5f1e4` / dark canvas with `#8ed462` / `#2ba0ff` / `#f5e211` subtle top indicator chips (`#2c2e2a` ink icons).
    *   Official Facebook card: White `50px` card pairing text on left with `CommunityPaperCutScene` on right (removing `fb-cover-banner.png` / `fb-page-preview.png`) and a `#ff705d` Coral Pop `btn-pill-coral` link (`#2c2e2a` ink text + dark circle icon — per `DESIGN.md` Service Card Link rule).
    *   Student Data Guarantee (`--surface-sandstone` `50px` band) & Community Guidelines (`2x2` `--surface-card` `20px` grid on narrow mobile / `50px` on `sm+`), Privacy CTA styled as `.btn-pill-maroon` (`#701a31` with `#ffffff` ink).
    *   Footer: Full-bleed `#f5e211` Sunshine Pop closing band (`bg-[#f5e211] dark:bg-[#282924]`, `#2c2e2a` / `#f5f1e4` ink text and underlined inline links, `pb-24 sm:py-10` clearing mobile floating dock; `Facebook Page` inline pill uses `#2c2e2a` ink border/text on `#f5e211`).
    *   Fullscreen splash transition (`L319`): change `bg-white` -> `bg-[var(--surface-canvas)]`; restyle `actionToast` (`L342-359`) and floating `Active Matchmaking Status` aside (`L365-401`, positioned `bottom-20 sm:bottom-4`) cleanly to `--surface-card` + hairline borders (`--radius-sheet`).
    *   Prune `app/page.tsx:25-66` dead `getAvatarForPseudonym`, `formatRelativeTime`, and 11 unused Lucide imports.

### 4. Interactive Walls, Chat, Modals, Compliance & Dead Code

*   All dense views (walls, comments, matchmaking, chat bubbles, dialogs) use `.surface-card` (`50px`) for outer hero/post frames and `.surface-sheet` (`20px`) / `--radius-chip` (`10px`) for inner rows, inputs, modals, and message bubbles so short copy never clips on `360px` viewports.
*   `ThemeModal.tsx` `CHAT_THEMES`: retain every theme's `dotColor`, `bubbleBg`, `headerBg`, and `maroon` `#701a31` default while replacing `#000000` `bubbleBorder`/`headerBorder` with subtle tonal hairline borders and aligning `maroon.chatFeedBg` to `#f5f1e4`.
*   `ChatRoom.tsx`: gate inline `chatFeedBg` / `headerBg` when `isDarkMode` is true so dark mode never gets painted over with pale feed backgrounds; move `replyTo` preview outside the `overflow-hidden` composer pill or use `20px` composer shell radius; remove `bg-gradient-*` and black outlines from `redgreenflag`/game cards (`L1093-1445`), `showInactivityAlert` (`L1864-1899`), and `btn-gumroad-*` call sites (`isAdminRoom` slate mode kept functional alongside `FloatingLines.jsx`).
*   Wire missing `.dark` semantic classes cleanly across `MidtermSzn.tsx`, `CampusGamesModal.tsx` (`isDarkMode` prop), `StreakModal.tsx`, `BlockUserModal.tsx`, `FeedbackModal.tsx`, `ReportModal.tsx`, `ReportNoteModal.tsx`, `BlockedUsersPage.tsx`, `BannedScreen.tsx`, plus dark gaps in `FreedomWall.tsx`, `MusicWall.tsx`, and `PostNotePage.tsx`.
*   Update `public/logo.svg` to drop `<feDropShadow>` and `#000000` `3.5px` strokes, matching flat `CoinMascot.tsx`.

--------------------------------------------------------------------------------

## Alternatives Considered

### Alternative A: Light-Only `DESIGN.md` Everywhere (Option A / Option B)
*   **Pros**: Single palette CSS with zero `.dark` maintenance surface and verbatim alignment with [DESIGN.md](../../DESIGN.md)'s light-only canvas and green chrome.
*   **Cons**: Eliminates stored user Dark Mode (`themeMode`), custom `CHAT_THEMES`, and `#701a31` Capitol University recognition.
*   **Rationale**: Not selected because late-night mobile users expect Dark Mode retention comfort and campus brand recognition (`Option C`: dual light/dark tokens + split accent ownership).

### Alternative B: Global `#701a31` Maroon Chrome Swap vs. Split-Accent Ownership
*   **Pros**: Places Capitol maroon prominently across every navigation link, tab, and wall button.
*   **Cons**: Replaces `#8ed462` Fresh Grass everywhere on light surfaces, turning the cream editorial canvas into heavy dark-red chrome.
*   **Rationale**: Split ownership (`#8ed462` chrome/walls vs. `#701a31` CU marks and default `CHAT_THEMES`) preserves both identities while maintaining `DESIGN.md` contrast balance.

### Alternative C: Client `useEffect` Theme Restoration vs. Inline Pre-Paint `<script>` vs. Cookie SSR
*   **Pros (`useEffect`)**: Zero inline `<script>` in `layout.tsx`. (`Cookie SSR`): Pure server-rendered `.dark` class without client JS.
*   **Cons (`useEffect`)**: Always flashes wrong canvas color before hydration when `capitalk_theme` opposes OS `prefers-color-scheme`. (`Cookie SSR`): Requires rewriting existing `localStorage` persistence in `useChatStore.ts` (`Non-Goals` violation).
*   **Rationale**: A tiny synchronous inline `<script>` in `app/layout.tsx` `<head>` eliminates FOUC cleanly while keeping `localStorage` contracts unchanged.

### Alternative D: Per-File Inline Modal/Helper Updates vs. Shared `ModalShell.tsx` & Token Layer
*   **Pros (Per-file)**: Zero new component files created.
*   **Cons (Per-file)**: Repeats `fixed inset-0` overlay styling, `Escape`/backdrop listeners, `.dark` wrappers, `FacebookIcon`, and `formatRelativeTime` across 20+ files—the exact drift that left `BlockUserModal`, `FeedbackModal`, `ReportModal`, and `ReportNoteModal` without dark mode.
*   **Rationale**: One minimal `ModalShell.tsx` + `formatRelativeTime.ts` + CSS surface utilities cuts duplicate JSX under `/ponytail`.

### Alternative E: Single-Pass 30-File Swap vs. 6-Phase Incremental Migration
*   **Pros (Single-pass)**: Slightly fewer intermediate commits.
*   **Cons (Single-pass)**: Deleting `.gumroad-*` in `globals.css` up front breaks builds and UI styling across ~10 unmigrated views until every file finishes.
*   **Rationale**: 6 incremental phases retaining `.gumroad-*` aliases until Phase 6 keep every intermediate phase type-safe and buildable.

### Alternative F: Strip All `DotLottieReact` Clips vs. Keep Active Animations (`12` files / `14` clips) + Prune Dead WebGL/Audio Files
*   **Pros (Strip all)**: Drops `@lottiefiles/dotlottie-react` from runtime bundle.
*   **Cons (Strip all)**: Removes established interactive feedback on streaks (`triggeredStreak.lottie`, `flamefire.lottie`), queue (`waiting.lottie`, `nobodyOnline.lottie`), loudspeaker (`megaphone.lottie`), reactions, and transitions across 12 components. Keeping active Lottie clips inside re-skinned cream/dark containers while deleting 6 dead files + unused WebGL deps preserves product retention feedback while trimming dead bundle weight (`FloatingLines.jsx` + `three` retained strictly for `isAdminRoom` per Non-Goals).

--------------------------------------------------------------------------------

## Non-Functional Requirements

*   **Accessibility & Contrast**: Enforce `>= 4.5:1` text and `>= 3:1` UI boundary contrast across light (`#f5f1e4`/`#ffffff`) and `.dark` (`#161714`/`#1f201c`) surfaces; `#2c2e2a` ink required on `#8ed462`/`#f5e211`/`#2ba0ff`/`#ff705d`; `Escape` + backdrop focus management via `ModalShell`; explicit `1px solid CanvasText` fallback borders under `@media (forced-colors: active)`.
*   **Security & Privacy**: Pre-paint `<script>` in `app/layout.tsx` reads only local `capitalk_theme`/`capitalk-storage.state.themeMode` booleans (`0`|`1`) with `try/catch` and writes no external requests or PII; inline SVGs in `PaperCutArt.tsx` use static trusted TSX elements (`no dangerouslySetInnerHTML` SVG injection).
*   **Performance & Latency**: Eliminate runtime overhead from unimported WebGL packages (`ogl`, `@react-three/fiber`) and dead files; avoid dynamic multi-hundred-KB image loads by replacing static landing PNG previews (`fb-*.png`) with compact static SVG (`PaperCutArt.tsx`); preserve `@vercel/analytics` and `SpeedInsights` telemetry in `app/layout.tsx`.
*   **Mobile Viewport Safety**: Maintain touch targets `>= 40px` and prevent horizontal scroll/text clipping down to `360px` via `.display-hero` `clamp(...)`, `--radius-sheet` (`20px`) on compact cards/chat bubbles/nested comments, and matching mobile dock bottom clearance (`bottom-20` / footer `pb-24`).
*   **Rollout & Rollback**: Executed incrementally across 6 buildable phases preserving temporary `.gumroad-*` CSS aliases until Phase 6 so any regression isolates cleanly to a single component batch and reverts via `git checkout` / `git revert` without database or API rollback.

## Risks & Limits

| Risk / Limit | Impact | Mitigation |
| --- | --- | --- |
| Removing `.gumroad-*` before callers migrate breaks intermediate builds | Broken UI/build mid-refactor | Keep legacy `.gumroad-*` aliases inside `globals.css` during Phases 1–5; delete only in Phase 6 after `Select-String` confirms `0` callers. |
| Switching to `Inter` `400`/`500` leaves `font-bold`/`font-black` synthesizing blurry faux-bold | Degraded typography | Audit and convert bold weights across every migrated file to `font-medium`/`font-normal`, enforced by Phase 6 regex gate. |
| Large 30+ file surface change touches `.dark` blind spots | Light boxes in dark mode (`MidtermSzn`, `StreakModal`, `CampusGamesModal`, dialogs) | Route modals through dark-aware `ModalShell.tsx` / semantic `--surface-*` CSS vars and audit all views in `.dark` at `360px` & `1280px`. |
| Dense `360px` layouts clip text under `50px` radius | Unreadable chat bubbles or landing jump buttons | Restrict `50px` strictly to outer cards/nav pill/CTAs (`>= sm` on 3-col cards); apply `20px` `--radius-sheet` on bubbles, comments, modals, and `< sm` 3-col tiles. |

--------------------------------------------------------------------------------

## Detailed Implementation Plan

### Incremental Phasing & Checkpoints

*   **Phase 1 — Foundation (`layout.tsx`, `globals.css`, shared `ModalShell`, `PaperCutArt`, `formatRelativeTime`)**: Establish tokens, `Inter` `400`/`500`, pre-paint script, and shared helpers while keeping temporary `.gumroad-*` CSS aliases -> Gate: `npx.cmd tsc --noEmit`.
*   **Phase 2 — Navigation, Brand & Landing Shell (`CoinMascot`, `public/logo.svg`, `Navbar`, `app/page.tsx`)**: Restyle pill nav, menu drawer, hero, sections, yellow footer -> Gate: `npx.cmd tsc --noEmit` + `npm.cmd run build`.
*   **Phase 3 — Walls & Composers (`FreedomWall`, `MusicWall`, `MidtermSzn`, `PostNotePage`, `DedicateSongPage`, `VinylDiskPlayer`, `AnimatedReactionPicker`)**: Migrate feeds, composers, reaction pills, audio players, and full `.dark` gaps -> Gate: `npx.cmd tsc --noEmit`.
*   **Phase 4 — Matchmaking, ChatRoom & Games (`RegistrationModal`, `MatchmakingScreen`, `ChatRoom`, `ThemeModal`, `CampusGamesModal`)**: Strip `CHAT_THEMES` `#000000` borders, isolate `chatFeedBg` in dark mode, decouple `replyTo`, clean game gradients, wire `isDarkMode` into games -> Gate: `npx.cmd tsc --noEmit`.
*   **Phase 5 — Retention, Safety & Compliance (`StreakModal`, `LoudspeakerLiveBanner`, `LoudspeakerModal`, `BlockUserModal`, `BlockedUsersPage`, `DeleteNoteModal`, `FeedbackModal`, `ReportModal`, `ReportNoteModal`, `PrivacyPolicy`, `TermsOfConduct`, `BannedScreen`, `AdminDashboard`)**: Migrate remaining overlays/views onto shared tokens and `ModalShell` -> Gate: `npx.cmd tsc --noEmit`.
*   **Phase 6 — Dead-Code & Legacy Alias Purge + Final Verification**: Remove legacy `.gumroad-*` aliases and `.bg-coin-pink` from `globals.css`, delete 6 dead components + 2 orphaned `public/images/fb-*.png` files, remove `ogl` and `@react-three/fiber` from `package.json`, run full Verification Plan.

### Target Files to Create, Modify, or Delete

#### 1. `lib/utils/formatRelativeTime.ts` (Create)
*   **Type / Scope**: Utility Helper (`Date formatting`)
*   **Proposed Changes**: Extract one shared `formatRelativeTime(timestamp, currentNow?)` function supporting ISO strings and epoch ms cleanly, replacing duplicate local copies in `Navbar.tsx`, `FreedomWall.tsx`, and `MidtermSzn.tsx`.

#### 2. `components/ModalShell.tsx` (Create)
*   **Type / Scope**: Shared Dialog Container (`React UI`)
*   **Proposed Changes**: Export a compact accessible overlay wrapper (`isOpen`, `onClose`, `title?`, `maxWidthClass?`, `variant?: 'center' | 'drawer' | 'sheet'`, `children`) implementing backdrop click close, `Escape` key handler, `--surface-card` + `border-[var(--border-hairline)]` + `--radius-sheet` (`20px`) styling, and built-in light/dark parity.

#### 3. `components/PaperCutArt.tsx` (Create)
*   **Type / Scope**: Editorial Illustration & Icon Module (`React SVG`)
*   **Proposed Changes**: Export `HeroPaperCutScene`, `CommunityPaperCutScene` (`{ className?: string }`, responsive `viewBox`, max-height clamps `max-h-[220px] sm:max-h-[260px]`, `stroke="currentColor"` using `--text-ink`, flat fills `#8ed462`, `#2ba0ff`, `#ff705d`, `#f5e211`, `#ffffff`, and small `#701a31` CU emblem), and shared `FacebookIcon`.

#### 4. [app/layout.tsx](../../app/layout.tsx) (Modify)
*   **Type / Scope**: App Router Root Layout
*   **Proposed Changes**: Switch `Poppins` (`300–800`) to `Inter` (`weight: ["400", "500"]`, `inter.variable`); add `export const viewport: Viewport = { colorScheme: 'light dark' }`; insert inline blocking pre-paint theme `<script>` in `<head>` reading `localStorage.getItem('capitalk_theme')` / `'capitalk-storage'` to prevent FOUC; update `<html className={cn("h-full antialiased", inter.variable, "font-sans")}>` and `<body className="min-h-full flex flex-col bg-[var(--surface-canvas)] text-[var(--text-ink)] selection:bg-[#8ed462] selection:text-[#2c2e2a] transition-colors duration-200">`.

#### 5. [app/globals.css](../../app/globals.css) (Modify)
*   **Type / Scope**: Global Design System Stylesheet
*   **Proposed Changes**: Phase 1 unifies `L24-86` and `L290-400` (eliminating unused `--sidebar-*`/`--chart-*` and duplicate white `:root` override, keeping `--background`/`--foreground`/`--border`/`--ring` synchronized), sets `@theme` font tokens to `--font-inter`, defines surface/ink/split-accent/semantic tokens (`color-scheme: light` on `:root`, `color-scheme: dark` on `.dark, [data-theme="dark"]`), adds Option C utilities (`.surface-card`, `.surface-sheet`, `.btn-pill-ghost`, `.btn-pill-coral`, `.btn-pill-grass`, `.btn-pill-maroon`, `.display-hero`), updates `.tracking-*` scales to `DESIGN.md` (`-2.12px`, `-4.86px`, `-8.4px`), preserves `::view-transition-*` and iOS `<640px` `16px` input guard, and adds `@media (forced-colors: active)` `1px solid CanvasText` border fallbacks. Phase 6 deletes temporary `.gumroad-*` aliases and legacy `.bg-coin-pink` rules once callers reach `0`.

#### 6. [components/CoinMascot.tsx](../../components/CoinMascot.tsx) & [public/logo.svg](../../public/logo.svg) (Modify)
*   **Type / Scope**: Capitol University Brand Marks
*   **Proposed Changes**: Remove `border-2 border-black` and `shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]` in `CoinMascot.tsx`, leaving `#701a31` fill + `1.5px` `--text-ink` hairline ring + `font-medium`; strip `<feDropShadow>` filter and `#000000` heavy strokes in `public/logo.svg` using `#2c2e2a` hairline outline on `#701a31` maroon with `#f5e211` accent dot.

#### 7. [components/Navbar.tsx](../../components/Navbar.tsx) (Modify)
*   **Type / Scope**: Floating Pill Navigation, Drawer, & Notifications
*   **Proposed Changes**: Restyle top header into floating `--surface-card` `50px` pill (`max-w-[1200px]`, `<12%` vh, `1px solid var(--border-hairline)` in light & dark). Desktop keeps Logo, Online pill (`#8ed462` dot), Streak badge, `Wall`/`Music`/`Loudspeaker` links (`15px` `Inter` `500` `--text-ink`), Bell, Theme toggle, compact active profile badge (`sm+`), ghost `Join` pill, and circular `~40px` `#8ed462` Menu Toggle (`#2c2e2a` Menu icon), moving `Blocked Users` out of top row to avoid `768px` wrap. Mobile top pill keeps Logo, Online pill, Streak, Theme toggle, and `#8ed462` Menu Toggle; mobile bottom dock converts into floating `50px` pill (`Home`, `Match`, `Wall`, `Music`, `Loudspeaker`, `Bell`). Convert `showMenuDrawer` and `showNotifPopover` (`L617` `sm:shadow-[6px_6px_...]`) onto `ModalShell` (`Escape`/backdrop dismiss, zero `4px`/`6px` offset shadows, drawer trimmed to secondary/utility links on `md+`), reusing shared `FacebookIcon` and `formatRelativeTime`.

#### 8. [app/page.tsx](../../app/page.tsx) (Modify)
*   **Type / Scope**: Landing Page, Floating Status Bar, & Footer Closing Band
*   **Proposed Changes**: Remove 13 unused imports/helpers (`L25-66`), change fullscreen splash `bg-white` (`L319`) to `bg-[var(--surface-canvas)]`, re-skin `actionToast` (`L342-359`) and floating `Active Matchmaking Status` bar (`L365-401`, `bottom-20 sm:bottom-4`, `.surface-sheet`) without black borders. Render Option C hero above fold (`"Talk across colleges."` `.display-hero`, concise subheadline, ghost `Start Matching` pill with `#2ba0ff` arrow dot, 3 quick-jump triggers with `--radius-sheet` `20px` on `< sm` `grid-cols-3`, `HeroPaperCutScene` below fold). Update `#features` (`50px` `.surface-card`), Facebook block (`CommunityPaperCutScene` + `#ff705d` coral CTA with `#2c2e2a` ink), Student Data Guarantee (`--surface-sandstone` card + `.btn-pill-maroon` CTA), Community Guidelines cards, and full-bleed `#f5e211` Sunshine Pop `<footer>` (`dark:bg-[#282924]`, `#2c2e2a` / `#f5f1e4` links with matching underlines, `pb-24 sm:py-10`). Convert all `font-bold`/`font-extrabold`/`font-black` to `font-medium` / `font-normal`.

#### 9. [components/FreedomWall.tsx](../../components/FreedomWall.tsx) (Modify)
*   **Type / Scope**: Freedom Wall Feed & Comments
*   **Proposed Changes**: Re-skin page, search/department filter bar (`#8ed462` active states + `#2c2e2a` ink), `50px` note cards (`20px` inner comment/reply rows, `10px` category chips), CU maroon department tags (`--accent-maroon-ink`), poll progress bars, `Load more notes` pill, and shared `formatRelativeTime`. Add full `.dark` / `--surface-*` parity to un-themed empty state (`L1802`), pagination (`L1831-1880`), `Load more` (`L1886-1893`), 3-dot menu (`L1239`), and image lightbox (`L2591-2616`).

#### 10. [components/MusicWall.tsx](../../components/MusicWall.tsx) (Modify)
*   **Type / Scope**: Song Dedications Wall
*   **Proposed Changes**: Apply `--surface-canvas`, `50px` white/dark track cards, `#8ed462` filter chrome (`#2c2e2a` ink), `#ff705d`/`#2ba0ff` small track punctuation dots, zero black shadows, CU college tags, and `.dark` semantic classes on currently light-locked empty state (`L1107-1111`), detail modal footer buttons (`L1423-1488`), and Reactors modal fallback (`L1722`).

#### 11. [components/MidtermSzn.tsx](../../components/MidtermSzn.tsx) (Modify)
*   **Type / Scope**: Midterm Event Feed
*   **Proposed Changes**: Add full light + `.dark` semantic token support (`--surface-canvas`, `--surface-card`, `--text-ink`, `--border-hairline`) across event feed cards (`50px`), reaction pickers, `20px` comment/reply sheets, comment-delete modal (`L1485-1525` replacing `border-black`), and mobile sticky footer (`L1527-1547`), reusing shared `formatRelativeTime`.

#### 12. [components/PostNotePage.tsx](../../components/PostNotePage.tsx) & [components/DedicateSongPage.tsx](../../components/DedicateSongPage.tsx) (Modify)
*   **Type / Scope**: Note & Song Composers
*   **Proposed Changes**: Re-skin composer wrappers to `50px` `--surface-card`, song/GIF pickers to `20px` `--surface-sheet`, inputs to `10px` hairline inputs, submit CTAs to `.btn-pill-grass` (`#8ed462` + `#2c2e2a`); add `.dark` styling to `PostNotePage.tsx` Sent Celebration overlay (`L1329`) and add `rounded-full` pill rounding to its `Share` button (`L835`).

#### 13. [components/VinylDiskPlayer.tsx](../../components/VinylDiskPlayer.tsx) & [components/AnimatedReactionPicker.tsx](../../components/AnimatedReactionPicker.tsx) (Modify)
*   **Type / Scope**: Audio Card & Message Reaction UI
*   **Proposed Changes**: Remove `border-2 border-black`, `shadow-[2px_2px_...]`, `shadow-2xl`, and inline `boxShadow` across `VinylDiskPlayer`, `AnimatedReactionPicker` (`L26`), and `AnimatedReactionBadge` (`L75`); adopt `--surface-card`/`--surface-sandstone`, `--border-hairline`, `#8ed462` (wall/neutral highlight) / `#701a31` (active chat badge) styling with `.dark` contrast.

#### 14. [components/RegistrationModal.tsx](../../components/RegistrationModal.tsx) & [components/MatchmakingScreen.tsx](../../components/MatchmakingScreen.tsx) (Modify)
*   **Type / Scope**: Onboarding Profile & Queue UI
*   **Proposed Changes**: Restyle registration card (`50px`), avatar tiles (`20px`), department select (`10px`), searching/timeout views (`50px`), preference modal (`ModalShell` `20px` + `#8ed462` selection fill with CU college icon tint), `Start Matching` CTA (`50px` ghost pill + `#2ba0ff` arrow dot), and `Try Again`/`Campus Wall` secondary buttons cleanly in light and dark modes.

#### 15. [components/ChatRoom.tsx](../../components/ChatRoom.tsx), [components/ThemeModal.tsx](../../components/ThemeModal.tsx), & [components/CampusGamesModal.tsx](../../components/CampusGamesModal.tsx) (Modify)
*   **Type / Scope**: Real-Time Chatroom, Room Themes, & Campus Games
*   **Proposed Changes**: Update `CHAT_THEMES` (`ThemeModal.tsx:23-136`) to tonal hairline borders (`#000000` borders removed; `maroon.chatFeedBg` set to `#f5f1e4`), wrap `ThemeModal` via `ModalShell` removing `Apply Theme` offset shadow (`L329`). In `ChatRoom.tsx`, suppress inline light `chatFeedBg` when `isDarkMode` is active (`L942-944`), extract `replyTo` outside the rounded input pill (`20px` active reply container), strip `bg-gradient-*` & black outlines from `redgreenflag`/game cards (`L1093-1445`), restyle `showInactivityAlert` (`L1864-1899`) and `.btn-gumroad-*` call sites (`isAdminRoom` keeps `FloatingLines.jsx`). Wire `isDarkMode` + `--surface-*` tokens through `CampusGamesModal` menus and boards.

#### 16. [components/StreakModal.tsx](../../components/StreakModal.tsx), [components/LoudspeakerLiveBanner.tsx](../../components/LoudspeakerLiveBanner.tsx), & [components/LoudspeakerModal.tsx](../../components/LoudspeakerModal.tsx) (Modify)
*   **Type / Scope**: Retention & PA Broadcast Surfaces
*   **Proposed Changes**: Add full `.dark` / `--surface-canvas` backdrop support and flat `#f5e211` / `#2c2e2a` `50px` pill CTA to `StreakModal.tsx`; re-skin `LoudspeakerLiveBanner` and `LoudspeakerModal` timetable slots/tabs inside `ModalShell` using `#8ed462` selected states while preserving `#701a31` as a selectable broadcast color swatch.

#### 17. [components/BlockUserModal.tsx](../../components/BlockUserModal.tsx), [components/BlockedUsersPage.tsx](../../components/BlockedUsersPage.tsx), [components/DeleteNoteModal.tsx](../../components/DeleteNoteModal.tsx), [components/FeedbackModal.tsx](../../components/FeedbackModal.tsx), [components/ReportModal.tsx](../../components/ReportModal.tsx), & [components/ReportNoteModal.tsx](../../components/ReportNoteModal.tsx) (Modify)
*   **Type / Scope**: Safety & Feedback Dialogs/Pages
*   **Proposed Changes**: Migrate all five modals onto `ModalShell` (`--radius-sheet` `20px`, full light & `.dark` contrast, zero `.gumroad-*` or black shadows, semantic `--color-danger-fill`/`--color-danger-ink` buttons) and update `BlockedUsersPage.tsx` (`50px` empty card, `20px` user cards) cleanly.

#### 18. [components/PrivacyPolicy.tsx](../../components/PrivacyPolicy.tsx), [components/TermsOfConduct.tsx](../../components/TermsOfConduct.tsx), [components/BannedScreen.tsx](../../components/BannedScreen.tsx), & [components/AdminDashboard.tsx](../../components/AdminDashboard.tsx) (Modify)
*   **Type / Scope**: Compliance, Enforcement & Admin Console
*   **Proposed Changes**: Convert `PrivacyPolicy.tsx` FAQs to accessible native `<details>` cards inside white `20px`/`50px` surfaces (reusing shared `FacebookIcon`); re-skin `TermsOfConduct.tsx` pillars on `--surface-canvas`/`--surface-card` (`#8ed462` accept pill, zero black offsets); update `BannedScreen.tsx` to `--surface-canvas`/`--surface-card` + semantic `--color-danger-border`/`--color-danger-fill` (`>= 4.5:1`); unify `AdminDashboard.tsx` stat cards (`50px`), filter tabs (`#8ed462`), danger action buttons (`--color-danger-fill`), and tables with zero `.gumroad-*` or black drop shadows.

#### 19. [package.json](../../package.json) (Modify) & Orphaned Files (Delete)
*   **Type / Scope**: Package Cleanup & Dead-File Deletion
*   **Proposed Changes**: Uninstall unreferenced `ogl` and `@react-three/fiber` in `package.json`; delete `components/BlockedUsersModal.tsx`, `components/CustomAudioPlayer.tsx`, `components/Prism.tsx`, `components/Silk.tsx`, `components/Silk.jsx`, `components/WebThreads.tsx`, `public/images/fb-cover-banner.png`, and `public/images/fb-page-preview.png` (`0` callers verified).

--------------------------------------------------------------------------------

### Verification Plan

*   **Compilation/Build**: Run `npx.cmd tsc --noEmit` and `npm.cmd run build` at Phase 1/2/3/4/5/6 checkpoints; both must exit `0` cleanly.
*   **Unit Tests**: `N/A — presentation-only CSS/JSX refactor`; package contains no unit-test harness. *(Core helpers `formatRelativeTime.ts` verified manually via TypeScript and runtime checks.)*
*   **Static Analysis & Linting**: Run `Select-String` across `app/` and `components/` after Phase 6 confirming `0` matches for `.gumroad-`, `shadow-\[`, `\bshadow-(2xs|xs|sm|md|lg|xl|2xl)\b` (except `shadow-none`), inline `boxShadow`, `border(-[234])? border-black`, legacy hexes (`#f4f4f0`, `#fbf9f5`, `#ff90e8`, `#ffc900`, `#00e599`), `font-(semibold|bold|extrabold|black)`, `Poppins`, or imports of deleted files (`BlockedUsersModal`, `CustomAudioPlayer`, `Prism`, `Silk`, `WebThreads`). *(Note: `npm run lint` fails on pre-existing `eslint.config.mjs` ESM import and stays outside UI rebrand scope.)*
*   **Test Coverage Requirement**: `N/A` (no JS unit coverage framework configured in repository); `100%` of target UI views/modals covered by static audit and runtime viewport sweep below.
*   **E2E/Integration**: Start `npm.cmd run dev` and inspect live rendered DOM + computed styles at both `360px` mobile width and `1280px` desktop width across Light (`#f5f1e4`) and Dark (`.dark`) modes:
    *   Confirm FOUC-free reload when `capitalk_theme='1'` on light OS (pre-paint script applies `.dark` before hydration).
    *   Confirm HTTP `200` on `/`, above-the-fold visibility of headline + `Start Matching` + 3 quick-jump cards, single-row floating pill nav without horizontal overflow at `360px`/`768px`/`1280px`, `ModalShell` `Escape` & backdrop focus return on Drawer/Notifications/Dialogs, `<details>` FAQ toggle in `PrivacyPolicy`, `isDarkMode` parity across `ChatRoom` (`ThemeModal`, `replyTo`, `CampusGamesModal`, `showInactivityAlert`, `isAdminRoom`), `FreedomWall`, `MusicWall`, `MidtermSzn`, `PostNotePage`, `DedicateSongPage`, `StreakModal`, `LoudspeakerModal`, `BannedScreen`, `AdminDashboard`, and `@vercel/analytics`/`SpeedInsights` scripts intact.

--------------------------------------------------------------------------------

*Drafted with EGM*
