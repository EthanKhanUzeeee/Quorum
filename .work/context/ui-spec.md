# Quorum UI spec (read by every builder) — from `Agents/WebAgent/design-profile.md` + owner brief, 2026-12-15
- Stack: React 19 + Vite + TS + Tailwind v4 (tokens in `frontend/src/index.css` `@theme`), React Router, TanStack Query, lucide-react icons.
- Mood: transparent, organized, trustworthy. **Light and dark** (owner asked for dark 2026-12-15; follows the device until switched); profile type, spacing, states and Do/Don't still apply.
- References in `design/` (style only, never copy brands or text): ref-1 ledger, ref-2 project cards, ref-3 compliance columns, ref-4 desktop dashboard grid (recolor light), ref-5 mobile home. Index: `design/references.md`.
- Fonts: Inter Variable (`font-sans`, all text) + JetBrains Mono (`font-mono`, labels, amounts, dates in lists) via @fontsource.
- Type scale (px, nothing else): 12 label · 14 body small · 16 body · 20 section · 32 title · 56 hero (72 at `lg`). Bold 700 only at 32+, 600 for 16-20 headings, 400 body. Tracking -0.03em at 32+.
- Labels: `font-mono` 12px UPPERCASE tracking +0.08em `text-ink/60`. Numbers `tabular-nums` everywhere. Money hero: ₱ + integer huge, centavos same size at 50% opacity.
- Spacing (px, nothing else): 4, 8, 12, 16, 24, 32, 48, 64. Card padding 16-24, gaps 12-16, sections 32-48. Screen padding 16 mobile, 32 desktop. Tap targets ≥ 44px.
- Colors (token → role):
  - `page` #F8FAFC app background · `surface` #FFFFFF cards, drawers, inputs · `line` #E2E8F0 hairlines and card borders.
  - `navy` #1E3A8A page titles · `blue` #2563EB the accent: main action, active tab/nav, progress fill, focus ring, links.
  - `ice` #DBEAFE selected rows, badges, highlight card, hover on white · `ink` #0F172A text (secondary `ink/70`, muted `ink/50`, never lighter).
  - `add` #15803D and `deduct` #B91C1C: **ledger only** (amount text, whole-row tint `add-tint` #DCFCE7 / `deduct-tint` #FEE2E2, add/deduct pill). Never for status, buttons or errors.
  - Status dots (dot + text, never filled backgrounds): `done` navy, `active` blue, `wait` #B45309 amber (also errors and missing items), `off` ink/50 (cancelled).
- Dark theme (same tokens, new values): `page` #0B0F17, `surface` #141A26, `line` #273043, `ice` #1E2A44, `ink` #E5E9F2, `navy` #BFDBFE (titles, done dot), `blue` #3B82F6, `blue-strong` #2563EB, `on-accent` #FFFFFF, `add` #4ADE80, `add-tint` #17352A, `deduct` #F87171, `deduct-tint` #3A1D23, `wait` #FBBF24. Light values of the new tokens: `blue-strong` = navy, `on-accent` #FFFFFF.
- Shape: cards `rounded-2xl` (16px), inputs/buttons `rounded-xl` (12px), chips/tabs/pills full. Cards = `bg-surface border border-line shadow-card` (`--shadow-card: 0 1px 2px rgb(15 23 42 / 0.06)`). No other shadows; drawers may use one `shadow-lg`.
- Icons: lucide-react, outline, `strokeWidth={1.5}`, 20px (24 in nav). No emoji in UI.
- Geometric accent: max one per screen (a thin blue rule under the hero, or the segmented bar).
- Layout:
  - `<768px`: single column, top bar (avatar + page title), bottom nav Home · Ledger · Projects · More (72px, safe-area padding). Home has top tabs (Updates · Ledger · Projects) and stacked cards with a bold date block (month 12px mono, day 32px bold) and status dot (ref-5).
  - `≥768px`: fixed 64px top bar (logo → Dashboard, user, theme, sign out; no page tabs), content max 1280px with 48px sides. Dashboard, Ledger, Projects and Compliance are one scrolling page, each section at least a screen tall. The endless half-wheel is the only page menu; it hides at the right edge (about 48px showing) and opens on hover, keyboard focus or tap. A logo-handle wedge (`logo-handle` token) sits fixed at 9 o'clock and marks the current page. Items: round icon bubble + label bar on `surface`; current is bigger, semibold, further out, with an `ink` bubble. Rings use the logo's fixed orange #FF5300 with a few purple #7C4DFF seats. `≥1024px`: dashboard grid of tiles (ref-4 layout): balance hero tile, reserved/available tiles, projects by status, to-audit, recent ledger, my projects.
  - Ledger list: 56px rows, date mono left, description + project chip, mono amount right (+ green / − red), hairline dividers, whole row tinted green or red; row click → right drawer (desktop) / full sheet (mobile).
  - Project cards: grid 1/2/3 columns (md/xl), top band `ice` with an outline doc icon, title, term, head, status dot, 2 small segmented bars (pre / post) (ref-2).
  - Compliance board: horizontal columns with header label + count + segmented bar (done blue, waiting amber, empty line), cards beneath (ref-3); scroll horizontally on mobile.
- Exactly one hero per screen (Dashboard + Ledger: balance; Project: status checklist; Compliance: none — the columns).
- States: every interactive component designs default, hover (`ice` or one shade darker), pressed (`scale-[0.98]`), focus (2px blue ring, offset 2), disabled (40%), empty, loading (skeletons in card shapes, spinner only inside a busy button), error (amber dot + "UPLOAD FAILED · Retry").
- Motion: none (owner, 2026-12-24). No transitions, keyframes, count-ups, press scaling or smooth scroll; states change instantly. Only exception (owner approved): the nav wheel (rings turn ~40s per turn, inner opposite to outer; slides in and out, glides ~170ms; hovered item slides and grows with a shadow) and smooth scroll to a section on wheel/logo click; all instant under `prefers-reduced-motion`.
- Quorum palette (owner, 2026-12-24; dark is the default). Dark token values: `page` #000000, `surface` #0A0A0A, `ice` #121212 (raised, hover, selected), `line` #2A2A2A, `line-strong` #3A3A3A, `ink` #FFFFFF (secondary #A0A0A0, muted #888888), `blue`/`blue-strong` = orange #FF5300 (main action, active, progress, focus), `on-accent` #000000, `navy` #FFFFFF (titles), `active-border` rgba(255,83,0,0.45), `glass` rgba(42,18,10,0.72) for dialogs and drawers, `purple` #C4A2FC / `purple-strong` #A875FF (done dot, secondary chips). Fonts: Space Grotesk `font-display` (titles, hero), Inter body, JetBrains Mono labels. Green/red stay ledger-only. The older blue/navy values above remain the light theme except accent #C24100.
- Logo (owner, 2026-12-24, "Sitting Senate" Q): `QuorumLogo` in `src/components/quorum-logo.tsx`, inline SVG of two seat rings (7 outer, 4 inner; orange #FF5300 (app accent), upper-right purple #7C4DFF) and a handle that is cream #F4F0E8 in dark and ink #0A0A0A in light; seat colors are fixed.
  `full` (mark + "Quorum" in `font-wordmark` Cormorant SC small caps, +0.15em) for top bar (`lg` up; `mark` below) and splash; `mark` (96px) above the sign-in tagline. Favicon `public/favicon.svg`.
  Balance hero number uses `text-purple` (#C4A2FC dark, #7C3AED light); nothing else takes purple for amounts.
- Copy: telemetry voice ("AUDITED · ₱4,500.00 · BUDGET PROPOSAL"); buttons verb + thing ("Upload proposal", "Confirm figures"); English only.
- Read-only users never see disabled edit buttons: hide officer actions instead. Locked documents show a lock icon + "LOCKED".
- Money: integer centavos from the API; format with `formatPeso` in `src/lib/money.ts` (₱1,234.50). Files kebab-case, exports PascalCase: components in `src/components/` (`money-hero.tsx` → `MoneyHero`), pages in `src/pages/` (`ledger-page.tsx`).
## Do / Don't (reviewer fails clear breaks)
- Do: green/red only for ledger amounts. Don't: green "success" or red "danger" buttons, badges or toasts.
- Do: one huge number per tile; blue only on the main action, active state and progress. Don't: blue icons, blue body text, several accents.
- Do: flat white cards with hairline + the one soft shadow. Don't: gradients, glows, coloured shadows, grey box inside grey box.
- Do: values from the type and spacing scales; tabular, right-aligned amounts. Don't: one-off sizes (15px, 22px gaps) or proportional digits.
