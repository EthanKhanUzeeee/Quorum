# Quorum

Records vault and live budget ledger for a student organization: project documents, Treasurer audits, OSA sign-offs and every peso in or out, readable by all members. Plan: `.work/plan.md`. API and data shapes: `.work/api-contract.md` (+ `sql/schema.sql`).

## Stack
- Frontend: React + Vite + TypeScript + Tailwind v4, React Router, TanStack Query, lucide-react, pnpm, Vitest, oxlint, Prettier.
- Backend: Node + Express + TypeScript, `pg`, plain SQL (no ORM), zod, Vitest + supertest, pnpm.
- Dependency list (owner-approved 2026-12-15): `.work/plan.md` → "Dependencies (owner-approved 2026-12-15)".

## Database
- Online: Render Postgres (`DATABASE_URL`). Laptop and tests: PGlite (Postgres in-process, `backend/.data/`), no install needed.
- Tables: `sql/schema.sql`; fake sample data: `sql/seed.sql` (`pnpm db:setup` in `backend/`).
- Files: Cloudflare R2 online, `backend/uploads/` locally (`STORAGE_DRIVER`).
- Sign-in: Google (XU domains); a new verified XU account joins the roster as a member, a deactivated one is refused. Local dev login with `DEV_LOGIN=true` (never in production) does not add people.

## Commands
- Backend (in `backend/`): `pnpm dev` (port 3001) · `pnpm db:setup` · `pnpm lint` · `pnpm typecheck` · `pnpm test` · `pnpm build` · all: `pnpm check`
- Frontend (in `frontend/`): `pnpm dev` (preview name `orgtrack`, port 5174; proxies `/api` to 3001) · `pnpm lint` · `pnpm typecheck` · `pnpm test` · `pnpm build` · all: `pnpm check`
- Preview of the API: name `orgtrack-api` (port 3001) in WebAgent `.claude/launch.json`.

## Design
- No Figma. References: `.work/context/design/` (ref-1..5 + `references.md`, from `brief.pdf`).
- Rules: `.work/context/ui-spec.md` (black and orange, dark by default; green/red only for ledger amounts; no animation).

## Repo format
- Branch `main` only. Remote `origin` = https://github.com/EthanKhanUzeeee/Quorum.git (push only with the owner's OK).
- Commits are plain imperative sentences with no prefix ("Add ledger page").
- Every folder has its own README with the sections in the WebAgent `repo-format.md`.
- Update the matching README and `.env.example` in the same change as the code.
- Database scripts go in `sql/`. Only the hub edits `sql/schema.sql`, together with `api-contract.md`.
