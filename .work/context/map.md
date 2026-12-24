# Map: Quorum

Backend T001-T010 and frontend T011-T025 are built (2026-12-15); signed-in layouts are not browser-checked. Run backend commands in `backend/`, frontend commands in `frontend/`.

## Top level
- `CLAUDE.md` — purpose, stack, database, commands, ports (frontend 5174, API 3001), repo format
- `README.md` — beginner setup steps, glossary, who can do what · `LICENSE` — MIT
- `.gitignore` — node_modules, dist, .env, backend/uploads, backend/.data, .work/results
- `sql/` — `schema.sql` (all tables, source of truth with the contract), `seed.sql` (fake term/users/projects/opening balance), `setup-local.sql` (psql), `README.md`

## .work/
- `plan.md` — decisions from the owner interview, screens, v1 done, build order, dependencies to approve
- `api-contract.md` — v0 endpoints, types, permissions, status engine, compliance columns
- `tasks/T001-T024.md` — backend T001-T010 (codex), frontend T011-T024 (claude; T014, T024 deepseek)
- `context/ui-spec.md` — light white/blue tokens, type, spacing, layout, Do/Don't
- `context/design/` — `brief.pdf`, ref-1..5 PNGs, `references.md`
- `context/handoff.md`, `log.md`, `lessons.md`

## backend/ (after T001-T010)
- `src/server.ts` listen · `src/app.ts` createApp(deps) · `src/config.ts` zod env
- `src/db/` Db interface: pg (DATABASE_URL) or PGlite (PGLITE_DIR / in-memory tests)
- `src/routes/` (index.ts mounts all) · `src/controllers/` · `src/middlewares/` (auth, csrf, upload, error-handler)
- `src/services/` users, terms, files, projects, project-status (checklist + status engine), edit-log, documents, ledger (postEntries, FOR UPDATE chain), extractions, template-parser/builder, audit, reserves, signatures, compliance, dashboard
- `src/storage/` local + R2 drivers · `src/lib/` errors, session, google-verifier, permissions, money
- `test/` Vitest + supertest; `test/helpers/` createTestDb, createTestApp

## frontend/ (after T011-T025)
- `src/main.tsx`, `src/app.tsx` routes · `src/index.css` tokens
- `src/lib/` api (CSRF header, ApiError), types (mirror contract), auth, permissions, money, google-identity
- `src/layout/` top bar and hidden wheel ≥768, four sections on one page, bottom nav <768
- `src/components/` shared UI (MoneyHero, Amount, StatusDot, SegmentedBar, Drawer, FileDrop, ...) + `/_ui` gallery in dev
- `src/pages/` dashboard, ledger, projects, project, compliance, admin, sign-in, not-found, no-access
- `src/features/` ledger, projects, project/{overview,notes,documents,signatures,figures}, audit (AuditDialog), compliance, dashboard, admin

## Key rules
- Money = integer centavos. Ledger append-only; reversals only.
- Green/red only for ledger amounts. Student Agreement files: officers + project heads only.
