# Handoff

## Completed
- 2026-12-15 Planning: schema + seed, plan, api-contract v0, ui-spec, tickets T001-T024.
- 2026-12-15 Backend T001-T010 built, checked, reviewed and committed (not pushed).
  Scaffold, Google sign-in, roster/terms, files, projects, documents, ledger, extractions,
  audits/signatures/compliance, dashboard. All under `backend/`.
- 2026-12-15 Frontend T011-T014 built and committed (not pushed): scaffold, shared components,
  shell + sign-in, status pages. All under `frontend/`.
- 2026-12-15 Feature screens T015-T024, T025 (count single missing signatures) and T026 (phone
  tab scrollbar) built, reviewed and committed on `main` (not pushed). Last full checks: backend
  126 tests, frontend 106 tests.
- 2026-12-15 Browser check against the real local backend: every screen at 375 and 1440 px,
  dashboard also at 768, compliance also at 1024. Tried for real: add and reverse a ledger
  entry, upload a budget file, read and confirm its figures, audit with the pre-filled reserve.

## Next
- Owner tries the app and lists changes.
- Then deploy (skill `deploy-render`, asks before pushing).

## Not yet checked in a browser
- Saving: new project, add/edit person, add term, set current term, edit details, assign heads,
  cancel project, notes, signatures, liquidation confirm.
- Layout: Edit person, Add term, Edit details, Assign heads, Cancel project and Log signature
  dialogs; notes tab at 375 px.

## Known issues
- T038 (2026-12-26): any verified XU Google account joins as a member. The Google `hd` claim is not checked, so a
  personal Google account registered with an XU address is also accepted.
- The local database now holds test data: ledger entries #2 and #3 (₱0.30 and its reversal) and
  an audited `test-budget.csv` with a ₱301.00 reserve on Fall Tryouts.
- "Missing signatures" counts only projects whose documents are done and audited, so a project
  still missing documents adds 0.
- Sample data: "Intramurals Skills Clinic" is cleared but has no documents (checklist 0/8).
- Dashboard at 768 px is mostly one column (T022 asked for two).
- One frontend test failed once (105/106) on a full `pnpm check`; later runs passed 106/106.
  The failing test's name was not captured.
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

## T039 (2026-12-26): test sign-in for every role
- Files: sql/seed.sql (new Hana Head, user 5, heads projects 1 and 2), sql/README.md, README.md, backend/README.md, backend/test/smoke.test.ts, frontend/src/pages/sign-in-page.tsx (+ test), frontend/.env.example, frontend/README.md.
- Existing local DBs: run `pnpm db:setup` in backend/ once to add Hana (stop the API first). If id 5 is already taken locally, Hana is skipped.
- Visual check: /sign-in at 375px if the button text ever wraps.

## T042 (2026-12-26): "Choose how to enter" picker after sign-in
- Files: frontend/src/pages/choose-role-page.tsx (+ test), frontend/src/lib/roles.ts, sign-in-page.tsx (+ test), app.tsx, layout/role-switcher.tsx, README.md, frontend/README.md.
- Shows only when user.canSwitchRole (OPEN_ROLE_SWITCH=true or ROLE_SWITCH_EMAILS). Owner wants it open to everyone for the prototype: set OPEN_ROLE_SWITCH=true on the Render backend.
- Later (not built): only Member open, other roles need an admin grant; Project head stays assignment-based.
