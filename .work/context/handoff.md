# Handoff

## Completed
- 2026-12-15 Planning: schema + seed, plan, api-contract v0, ui-spec, tickets T001-T024.
- 2026-12-15 Backend T001-T010 built, checked, reviewed and committed (not pushed).
  Scaffold, Google sign-in, roster/terms, files, projects, documents, ledger, extractions,
  audits/signatures/compliance, dashboard. All under `backend/`.
- 2026-12-15 Frontend T011-T014 built and committed (not pushed): scaffold, shared components,
  shell + sign-in, status pages. All under `frontend/`.

## Next
- Committed: T015, T016, T017, T025 (layouts not browser-checked).
- T018 building, then T019-T024.

## Ready for visual QA (route + viewport, 375 and 1440 px)
- Checked: `/sign-in`, `/_ui` (dev only).
- Not checked (needs a signed-in user): shell and sidebar/bottom nav (T013), not-found and
  no-access pages (T014). Both tickets are `review`, not `pass`.

## Known issues
- No `.env` files yet, so sample-user sign-in is off locally (copy each `.env.example`).
- Real Google sign-in and Cloudflare R2 are not tested against the live services.
- Ledger concurrency is tested on PGlite only, not a real PostgreSQL server.
- `signatures-service.ts`: PUT can still change a sign-off on a cleared or cancelled project
  (contract only blocks DELETE on cleared).
- api-contract does not say that a bad Google token returns 401 (built that way; add the line).
- Google's button is 40px tall (target 44); blue focus ring is faint on the navy sidebar;
  the phone "More" sheet can reopen after browser Back.
- Codex wrapper: its retry command lacks the sandbox setting (see `lessons.md`).
- Leftovers to delete once the owner agrees: `../orgtrack-t006`, `-t007`, `-t008`
  (merged build copies) and `.pnpm-store/`.
- `missingSignatures` counts single signatures (owner decision, built in T025).
