# Handoff

## Completed
- 2026-12-15 Planning: schema + seed, plan, api-contract v0, ui-spec, tickets T001-T024.
- 2026-12-15 Backend T001-T010 built, checked, reviewed and committed (not pushed).
  Scaffold, Google sign-in, roster/terms, files, projects, documents, ledger, extractions,
  audits/signatures/compliance, dashboard. All under `backend/`.
- 2026-12-15 Frontend T011-T014 built and committed (not pushed): scaffold, shared components,
  shell + sign-in, status pages. All under `frontend/`.
- 2026-12-15 Feature screens T015-T024 and T025 (count single missing signatures) built,
  reviewed and committed on `main` (not pushed). Last full checks: backend 126 tests, frontend
  106 tests.

## Next
- Browser checks of every signed-in screen at 375 and 1440 px (below), then set the `review`
  tickets to `pass`.
- Then deploy (skill `deploy-render`, asks before pushing).

## Ready for visual QA (route + viewport, 375 and 1440 px)
- Checked: `/sign-in`, `/_ui` (dev only).
- Not checked (needs a signed-in user). All these tickets are `review`, not `pass`:
  - shell and sidebar/bottom nav (T013), not-found and no-access (T014)
  - `/` dashboard (T022), also 768 and 1024 px
  - `/ledger`, `/ledger/:id`, add and reverse entry (T015, T016)
  - `/projects` and New project (T017)
  - `/projects/:id` overview, notes, documents, figures (T018-T020)
  - `/compliance` (T021), also 1024 px: columns are only about 130px wide there
  - `/admin/roster`, `/admin/terms` (T023)

## Known issues
- No `.env` files yet, so sample-user sign-in is off locally (copy each `.env.example`). A deny
  rule blocks agents from those files, so the owner copies them.
- One frontend test failed once (105/106) on a full `pnpm check`; three reruns passed 106/106.
  The failing test's name was not captured.
- The frontend has never run against the real backend; its tests mock the API.
- Real Google sign-in and Cloudflare R2 are not tested against the live services.
- Ledger concurrency is tested on PGlite only, not a real PostgreSQL server.
- `signatures-service.ts`: PUT can still change a sign-off on a cleared or cancelled project
  (contract only blocks DELETE on cleared).
- api-contract does not say that a bad Google token returns 401 (built that way; add the line).
- Compliance board picks the document to audit from the wording of `nextStep`.
- Reverse entry: on a 409 "already reversed" the dialog closes before the message is read.
- Project page lists at most 100 ledger entries.
- Google's button is 40px tall (target 44); blue focus ring is faint on the navy sidebar;
  the phone "More" sheet can reopen after browser Back.
- Codex wrapper: its retry command lacks the sandbox setting (see `lessons.md`).
- Leftovers to delete once the owner agrees: `../orgtrack-t006`, `-t007`, `-t008`
  (merged build copies), `.pnpm-store/` and the unused
  `frontend/src/pages/placeholder-page.tsx`.
