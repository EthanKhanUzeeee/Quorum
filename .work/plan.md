# Quorum plan (v1) — 2026-12-15

## What and who
Records vault + live budget ledger for one student organization (25-50 members, 5-8 officers).
Project documents, Treasurer audits, OSA sign-offs and every peso added or spent live in one place that survives
leadership turnover. All members read everything (except Student Agreement Form files); officers and project heads write.
Brief: `.work/context/design/brief.pdf`. Mood: transparent, organized, trustworthy. Desktop first, responsive to phones.

## Decisions (owner interview, 2026-12-15)
1. Stack: React + Vite + TS + Tailwind frontend; Node + Express + TS backend with `pg` and plain SQL (`sql/`); Vitest (+ supertest). pnpm.
2. Database: Render Postgres online; PGlite (Postgres in-process) on the laptop and in tests, because PostgreSQL is not installed locally (hub assumption, see Open items).
3. Files: Cloudflare R2 online (private bucket, streamed by the backend); local `backend/uploads/` in dev. PDF, XLSX, CSV, JPG, PNG; max 10 MB.
4. Access: Google sign-in, XU domains only (@my.xu.edu.ph, @xu.edu.ph), and any verified XU account joins as a member on first sign-in (changed 2026-12-26; before that, roster emails only). Admins can deactivate people. First admin from `ADMIN_EMAILS`.
5. Roles: admin, treasurer, officer, member (several per person). Project Head / Co-Head per project, may be members; they edit their own project.
6. Extraction v1: Quorum Excel/CSV template is read automatically; PDFs are stored and their figures typed into the same review form. Treasurer always confirms. PDF parsing is v2.
7. Reserves: auditing a Budget Proposal reserves its amount (Balance / Reserved / Available). Confirming the liquidation posts the real entries and releases the reserve.
8. Ledger is append-only; fixes are reversing entries. Entries may have no project (dues, opening balance).
9. Audited or fully signed documents lock; corrections are new versions, history stays. Narrative notes stay editable; each save writes an Edit Log.
10. Student Agreement Form files: officers and that project's heads only.
11. Terms: admins create them and mark one current; new projects default to it.
12. Look: light white/blue palette from the brief + design-profile type/spacing/states. Inter + JetBrains Mono. Green/red only for ledger.
13. Dues v1 = lump-sum "dues" additions; per-member dues is v2.
14. Status flow: draft → pre_event → approved → post_event → cleared (+ cancelled). Exact rules in `api-contract.md`.
15. Signatures: President, Moderator, OSA-SACDEV Coordinator; each a check with date, logger, optional photo; any order; on the pre package and on the Liquidation Report.
16. GitHub: origin = https://github.com/EthanKhanUzeeee/Quorum.git; no push until the owner says so. License MIT. Not online yet.

## Screens (v1)
- Sign in (Google button; "not on roster" and "wrong domain" states).
- Dashboard: desktop tile grid (ref-4, light) / mobile Home with top tabs and stacked cards (ref-5).
- Ledger: balance hero (Balance · Reserved · Available), search + filters, green/red rows, entry drawer (lines, receipt, project, before/after). Treasurer: Add entry, Reverse.
- Projects: card grid with status tabs, search, term filter (ref-2); New project (officers).
- Project detail: overview + checklist hero, Documents (pre/post slots, upload, versions, audit, lock), Signatures, Figures (template upload / manual → Treasurer review → confirm), Notes + Edit log.
- Compliance tracker: columns Pre-event docs · To audit · Signatures · Post-event · Cleared with segmented bars (ref-3).
- Admin: Roster (add email, roles, deactivate), Terms (create, set current).
- Status pages: 404, no access.

## v1 is done when
An officer signs in with XU Google, creates a project in the current term, uploads pre- and post-event documents and the Excel
budget/liquidation template; the Treasurer audits and confirms the parsed figures into the ledger; signatures are logged until the
project shows Cleared; and a member on a phone sees the balance and opens a deduction to see its items and receipt.

## Build order
1. Backend T001-T010 (codex): scaffold → auth → roster/terms → files → projects → documents → ledger → extractions → compliance/status → dashboard.
2. Frontend T011-T014: scaffold, components, shell + auth, status pages.
3. Frontend features T015-T024 against the finished API (claude-builder by default; deepseek for small mechanical tickets).
4. Hub: browser check at 375 and 1440 px with seed data; antigravity tickets for any visual mismatch (one route, one width, a screenshot).

## Dependencies (owner-approved 2026-12-15)
- backend: express, pg, @electric-sql/pglite, google-auth-library, jose, cookie-parser, multer, exceljs, @aws-sdk/client-s3, zod, dotenv; dev: typescript, tsx, vitest, supertest, oxlint, prettier, @types/*.
- frontend: react, react-dom, react-router, @tanstack/react-query, lucide-react, @fontsource-variable/inter, @fontsource/jetbrains-mono, tailwindcss + @tailwindcss/vite; dev: vite, typescript, @types/react, @types/react-dom, vitest, jsdom, @testing-library/react, @testing-library/jest-dom, @testing-library/user-event, oxlint, prettier.
- Google sign-in uses the Google Identity Services script at runtime (no package).

## Open items (not blocking tickets)
- Google OAuth client ID and R2 bucket: the owner creates them at deploy time (deploy-render skill).
- PGlite for local dev/tests is a hub choice: no local PostgreSQL install found. Swap to a local Postgres any time via `DATABASE_URL`.
- v2 ideas: PDF parsing, per-member dues, email reminders, CSV export of the ledger.
