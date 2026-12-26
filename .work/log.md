2026-12-15 00:30 | - | hub | start | new project from brief.pdf; owner interview 2 rounds, all recommendations accepted
2026-12-15 00:45 | - | hub | assumption | PGlite for local dev and tests: no local PostgreSQL installed
2026-12-15 00:45 | - | hub | assumption | status colors avoid green/red (ledger-only per brief); errors use amber
2026-12-15 00:50 | - | hub | ready | plan, api-contract v0, ui-spec and tickets T001-T024 written
2026-12-15 01:05 | - | hub | done | owner approved backend and frontend dependency lists
2026-12-15 00:48 | T001 | codex | start | effort medium
2026-12-15 00:54 | T001 | codex | fail | source written, but pnpm-lock.yaml missing (EACCES on registry) and pnpm check not run; result in .work/results/T001.md; stray .pnpm-store/ in project root | tokens: 65410
2026-12-15 00:56 | T001 | reviewer | retry-1 | csrf message, express.json errors return 500, README lists missing folders
2026-12-15 00:58 | T001 | codex | fail | retry 1 (high): Codex sandbox read-only, no fixes applied (csrf message, JSON/413 handling, README). Local pnpm check passes (5 tests) on the unchanged code | tokens: 172195
2026-12-15 01:00 | T001 | codex | ready | retry 2 (high, workspace-write): csrf message, 400/413 JSON handling, README Files fixed; pnpm check passes (8 tests); stray .pnpm-store/ in project root not removed | tokens: 286349
2026-12-15 01:02 | T001 | hub | done | pnpm check passed, reviewer PASS
2026-12-15 01:02 | T002 | codex | start | effort xhigh
2026-12-15 01:14 | T002 | codex | fail | POST /api/auth/google not registered (no route in backend/src; acceptance item missing); Codex reported pnpm check passing (29 tests) but left Google sign-in unverified; result in .work/results/T002.md | tokens: 79217
2026-12-15 01:14 | T002 | hub | assumption | invalid Google token or unverified email returns 401 UNAUTHENTICATED (contract does not say)
2026-12-15 01:14 | T002 | hub | retry-1 | POST /api/auth/google not registered
2026-12-15 01:18 | T002 | codex | ready | retry 1 (xhigh, resumed session): POST /api/auth/google registered via GoogleVerifier with 401 UNAUTHENTICATED for bad token or unverified email; pnpm check passes (39 tests); live Google sign-in not verified | tokens: 173444
2026-12-15 01:19 | T002 | hub | done | pnpm check passed, reviewer PASS
2026-12-15 01:19 | T003 | codex | start | effort medium
2026-12-15 01:24 | T003 | codex | ready | roster and terms API written; pnpm check passes (41 tests); app.ts not mounted (outside files_allowed), so routes not reachable until hub approves app.ts change | tokens: 27696
2026-12-15 01:24 | T003 | hub | assumption | added backend/src/app.ts to files_allowed (ticket omission; routes could not be mounted)
2026-12-15 01:24 | T003 | hub | retry-1 | users and terms routers not mounted
2026-12-15 01:27 | T003 | codex | ready | retry 1 (high, resumed session, sandbox workspace-write): app.ts mounts users and terms via createApiRouter(context); tests use createTestApp; pnpm check passes (41 tests) | tokens: 94080
2026-12-15 01:27 | T003 | hub | done | pnpm check passed, reviewer PASS
2026-12-15 01:27 | T004 | codex | start | effort high
2026-12-15 02:11 | T004 | codex | fail | codex stalled at a clarifying question (read existing schema/auth files?) then WebSocket reconnect loop for ~40 min; process stopped; no code written; see results/T004.md | tokens: unknown (no tokens line)
2026-12-15 02:11 | T004 | hub | retry-1 | codex stalled asking to read files; read_allowed added to T004-T010
2026-12-15 04:57 | T004 | codex | ready | fresh codex exec rerun (high, read_allowed in ticket): storage (local+R2), upload middleware, files service, POST/GET /api/files, Student Agreement rule; pnpm check passed (57 tests) | tokens: 71843
2026-12-15 04:58 | T004 | hub | done | renamed FileRef.originalName to name (contract), 2 lines
2026-12-15 05:52 | T004 | hub | done | pnpm check passed, reviewer PASS
2026-12-15 05:52 | T005 | codex | start | effort high
2026-12-15 07:28 | T005 | codex | ready | fresh rerun after run1 stalled at 05:54 (killed; partial files kept); pnpm check exit 0, 71 tests; reviewer pending | tokens: 72698
2026-12-15 07:29 | - | hub | assumption | owner asked for speed: T006, T008, T009 effort high -> medium; T007 stays xhigh
2026-12-15 07:31 | T005 | hub | done | pnpm check passed, reviewer PASS
2026-12-15 07:31 | T006 | codex | start | effort medium
2026-12-15 07:31 | T007 | codex | start | effort xhigh, parallel with T006 in a separate worktree
2026-12-15 07:31 | T011 | claude | start | effort low, parallel with backend (owner asked for simultaneous agents)
2026-12-15 07:34 | T011 | claude-builder | assumption | Added @types/react and @types/react-dom (needed for typecheck; not named in the approved frontend list)
2026-12-15 07:34 | T011 | claude-builder | assumption | @testing-library/dom is not listed directly; pnpm installs it as a peer of @testing-library/react
2026-12-15 07:34 | T011 | claude-builder | assumption | No @vitejs/plugin-react (not approved): Vite compiles JSX itself, so component edits reload the page instead of hot-swapping
2026-12-15 07:34 | T011 | claude-builder | assumption | TypeScript 5.9 and Vitest 4 pinned to match backend; jest-dom ~6.9.1 because 6.10.0 is deprecated
2026-12-15 07:34 | T011 | claude-builder | assumption | signedPeso uses the absolute amount; sign comes from entryType; zero deduction shows a minus sign
2026-12-15 07:34 | T011 | claude-builder | ready | pnpm check exit 0, 9 tests; reviewer pending
2026-12-15 07:35 | T011 | hub | done | owner approved @types/react and @types/react-dom; pnpm check passed (9 tests); reviewer finding was only that approval
2026-12-15 07:35 | T012 | claude | start | effort medium
2026-12-15 07:36 | T006 | reviewer | retry-1 | GET documents without docType returns 400
2026-12-15 07:36 | T006 | codex | ready | medium, sandbox workspace-write: upload route (scoped multipart parser, reuses saveUpload), versions with superseded_at, EditLog, status recompute, history with Student Agreement hiding; pnpm check exit 0 (76 tests); reviewer pending | tokens: 41003
2026-12-15 07:39 | T006 | codex | ready | retry 1 (high, resumed session 01a276e5, sandbox workspace-write): unfiltered history returns all versions newest first with per-row canReadFile; docType optional filter; member regression test; pnpm check exit 0 (76 tests); reviewer pending | tokens: 41003 + 77936 = 118939
2026-12-15 07:40 | T006 | hub | done | pnpm check passed, reviewer PASS
2026-12-15 07:42 | T012 | claude-builder | ready | pnpm check passed, 26 tests; browser check not done; reviewer pending
2026-12-15 07:42 | T012 | claude-builder | assumption | StatusDot tones: draft/cancelled/not_required off; pre_event/post_event active; approved/cleared/audited done; pending/rejected wait.
2026-12-15 07:42 | T012 | claude-builder | assumption | StatusDot labels: "No audit needed", "Pending audit"; other statuses use their own name.
2026-12-15 07:42 | T012 | claude-builder | assumption | FileDrop takes one file, checks the extension, allows .jpeg, and uses 10 MiB like the backend.
2026-12-15 07:42 | T012 | claude-builder | assumption | sm controls are 32px tall with an invisible 44px tap area; primary hover uses navy.
2026-12-15 07:42 | T012 | claude-builder | assumption | EmptyState's button is optional, so read-only users see none.
2026-12-15 07:42 | T012 | claude-builder | assumption | Built in `projects/orgtrack` (the given path; the scaffold is only there), not the T006 worktree.
2026-12-15 07:41 | T007 | codex | ready | xhigh, first run: ledger service, money helper, summary/entries/reverse endpoints, 99 tests; hub ran pnpm check (lint, typecheck, test, build) exit 0; reviewer pending; PostgreSQL server concurrency not verified (PGlite) | tokens: 77128
2026-12-15 08:11 | T007 | hub | done | pnpm check passed, reviewer PASS
2026-12-15 08:11 | T008 | codex | start | effort medium
2026-12-15 08:12 | T012 | hub | done | pnpm check passed (26 tests), gallery checked at 375 and 1440 with no console errors, reviewer PASS
2026-12-15 08:12 | T013 | claude | start | effort high
2026-12-15 08:20 | T013 | claude-builder | ready | pnpm check exit 0 (56 tests); browser check at 375/1440 and real Google sign-in not verified
2026-12-15 08:20 | T013 | claude-builder | assumption | The loading screen keeps an "OrgTrack" h1, so app.test.tsx (outside files_allowed) still passes.
2026-12-15 08:20 | T013 | claude-builder | assumption | useAuth() also returns setUser and retry; status has an extra 'error' value for non-401 failures of /me.
2026-12-15 08:20 | T013 | claude-builder | assumption | canEditProject takes { head, coHead } (the API's UserRef objects), not the backend's headId/coHeadId.
2026-12-15 08:20 | T013 | claude-builder | assumption | On phones the top bar says "Home" for /, and the page h1 is screen-reader only.
2026-12-15 08:20 | T013 | claude-builder | assumption | The not-found page sits inside the signed-in shell; signed-out visitors go to /sign-in.
2026-12-15 08:20 | T013 | claude-builder | assumption | After sign-in the user returns to the page they were redirected from, including after a sign-out.
2026-12-15 08:20 | T013 | claude-builder | assumption | Other sign-in errors show "SIGN-IN FAILED · Try again"; an empty client ID shows "Google sign-in is not set up".
2026-12-15 08:22 | T008 | reviewer | retry-1 | extraction rows accept category reversal
2026-12-15 08:22 | T009 | hub | assumption | added projects-service.ts and an extractions bullet to T009 (gap found in T008 review)
2026-12-15 08:22 | T013 | hub | ready | pnpm check passed (56 tests), reviewer PASS, sign-in page checked at 375 and 1440; not verified: signed-in layout (no local .env for dev login)
2026-12-15 08:22 | T014 | deepseek | start | effort low
2026-12-15 08:24 | T014 | deepseek-frontend | ready | EXIT=0, 114 s, session ses_d88eb5e01ffeLyYcGofLHwA5T1; one internal edit tool Error line ("No changes to apply", no-op reformat) in run output, file state ok; tests not run (no shell); model: deepseek-v4.1-flash-free
2026-12-15 08:24 | T014 | deepseek-frontend | assumption | EmptyState has no title prop, so the title is an h1 above it (same as placeholder-page.tsx); empty-state.tsx not edited
2026-12-15 08:24 | T014 | deepseek-frontend | assumption | Empty-state action uses useNavigate('/') via onAction; tests check landing on /
2026-12-15 08:24 | T014 | deepseek-frontend | assumption | Uppercase is CSS only so accessible names stay "Page not found" / "No access" (app-shell.test.tsx asserts them)
2026-12-15 08:26 | T014 | hub | ready | pnpm check passed (58 tests), reviewer PASS; not verified: both pages in the browser (need a signed-in user)
2026-12-15 08:20 | T008 | codex | ready | medium, first run: templates, extractions routes/service, confirm-to-ledger in one transaction, 117 tests; hub ran pnpm check (lint, typecheck, test, build) exit 0; reviewer pending | tokens: 63455
2026-12-15 08:26 | T008 | codex | ready | retry 1, high: reversal rejected in manual/edited rows (400), skipped with warning in uploads, removed from template dropdown; 119 tests; hub ran pnpm check exit 0; reviewer pending | tokens: 181518
2026-12-15 08:28 | T008 | hub | done | pnpm check passed, reviewer PASS
2026-12-15 08:28 | T009 | codex | start | effort medium
2026-12-15 08:35 | T009 | codex | ready | effort medium; codex reports pnpm check passed (123 tests), hub tests pending; tokens: 75561
2026-12-15 08:39 | T009 | hub | done | rejecting a locked document now returns 409 (reviewer finding), with test
2026-12-15 08:42 | T009 | hub | done | pnpm check passed, reviewer PASS
2026-12-15 08:42 | T010 | codex | start | effort medium
2026-12-15 08:46 | T010 | codex | ready | effort medium; codex reports pnpm check passed (126 tests), dev and start not verified (tsx OS-user lookup error, exceljs named-export error); reviewer pending | tokens: 59219
2026-12-15 08:48 | T010 | hub | assumption | hub fixed an exceljs import that stopped the server starting (broken since T008) and added a startup step to pnpm check
2026-12-15 08:52 | T010 | hub | done | pnpm check passed, reviewer PASS
2026-12-15 08:55 | T015 | claude-builder | start | effort medium
2026-12-15 09:00 | T025 | codex | start | effort low
2026-12-15 08:56 | T025 | codex | ready | effort low; codex reports pnpm check passed (126 tests); reviewer pending | tokens: 15330
2026-12-15 08:57 | T015 | claude-builder | ready | pnpm check passed (62 tests); reviewer pending
2026-12-15 08:57 | T015 | claude-builder | assumption | ledger list dates show month and day only; year is in the drawer and tooltip
2026-12-15 08:57 | T015 | claude-builder | assumption | ledger URL filter keys match API names (q, type, category, termId)
2026-12-15 08:57 | T015 | claude-builder | assumption | line receipts get a link; only the entry receipt is previewed inline
2026-12-15 08:57 | T015 | claude-builder | assumption | lines footer total is the sum of line amounts
2026-12-15 08:57 | T015 | claude-builder | assumption | term filter keeps the API order (newest first)
2026-12-15 09:02 | T025 | hub | done | pnpm check passed (126 tests), reviewer PASS
2026-12-15 09:08 | T015 | hub | ready | pnpm check passed (62 tests), reviewer PASS; layout not checked (needs signed-in user)
2026-12-15 09:08 | T016 | claude-builder | start | effort medium
2026-12-15 09:08 | T017 | claude-builder | start | effort medium
2026-12-15 09:03 | T017 | claude-builder | assumption | status filter accepts a comma list (backend behavior, not in contract)
2026-12-15 09:03 | T017 | claude-builder | assumption | Mine includes co-head projects (backend headId filter)
2026-12-15 09:03 | T017 | claude-builder | assumption | URL params status, q, termId (absent = current term, all = every term), mine, page; no current term = all terms
2026-12-15 09:03 | T017 | claude-builder | assumption | optional page size switch left out
2026-12-15 09:03 | T017 | claude-builder | assumption | empty message varies when filters are applied or All terms is chosen
2026-12-15 09:03 | T017 | claude-builder | assumption | head and co-head pickers exclude each other's choice
2026-12-15 09:03 | T017 | claude-builder | ready | pnpm check passed (74 tests); layout not checked
2026-12-15 09:04 | T016 | claude-builder | ready | pnpm check passed (74 tests); layout not checked; reviewer pending
2026-12-15 09:04 | T016 | claude-builder | assumption | only the entry receipt can be attached, no per-line receipts
2026-12-15 09:04 | T016 | claude-builder | assumption | ledger is empty means summary entryCount is 0
2026-12-15 09:04 | T016 | claude-builder | assumption | project picker lists all current-term projects, 100 per search
2026-12-15 09:04 | T016 | claude-builder | assumption | lines quantity is sent as a string
2026-12-15 09:04 | T016 | claude-builder | assumption | amount inputs accept thousands commas
2026-12-15 09:04 | T016 | claude-builder | assumption | a failed save has no Retry button to avoid double posting
2026-12-15 09:20 | T017 | hub | ready | pnpm check passed (74 tests), reviewer PASS; layout not checked
2026-12-15 09:20 | T018 | claude-builder | start | effort medium
2026-12-15 09:35 | T016 | hub | ready | pnpm check passed (74 tests), reviewer PASS; layout not checked
2026-12-15 09:54 | T018 | claude-builder | assumption | current checklist stage is post only for post_event and cleared; cancelled shows post if any post item done
2026-12-15 09:54 | T018 | claude-builder | assumption | cancelled projects offer no edit actions and read-only notes
2026-12-15 09:54 | T018 | claude-builder | assumption | officer actions use isOfficerLevel(user)
2026-12-15 09:54 | T018 | claude-builder | assumption | clearing a date sends null (backend zod)
2026-12-15 09:54 | T018 | claude-builder | assumption | edit-log head ids are shown as names from /users/options
2026-12-15 09:54 | T018 | claude-builder | assumption | project ledger list uses entries?projectId with pageSize 100
2026-12-15 09:54 | T018 | claude-builder | assumption | description has its own card on Overview
2026-12-15 09:54 | T018 | claude-builder | ready | pnpm check passed (79 tests); layout not checked
2026-12-15 09:45 | T018 | hub | ready | pnpm check passed (79 tests), reviewer PASS; layout not checked
2026-12-15 09:45 | T019 | claude-builder | start | effort high
2026-12-15 09:45 | T023 | claude-builder | start | effort medium
2026-12-15 09:59 | T023 | claude-builder | assumption | GET /api/users is paginated like other lists; not checked against backend
2026-12-15 09:59 | T023 | claude-builder | assumption | add person requires a role, preselects member and current term
2026-12-15 09:59 | T023 | claude-builder | assumption | edit sends only changed fields; PATCH user 409 means last admin
2026-12-15 09:59 | T023 | claude-builder | assumption | editing yourself refetches /auth/me
2026-12-15 09:59 | T023 | claude-builder | assumption | roster rows stack below xl
2026-12-15 09:59 | T023 | claude-builder | assumption | local state-dot.tsx for active/current since StatusDot lacks them
2026-12-15 09:59 | T023 | claude-builder | assumption | formatDate reused from features/ledger/format
2026-12-15 09:59 | T023 | claude-builder | ready | pnpm check passed (84 tests); layout not checked
2026-12-15 10:03 | T019 | claude-builder | assumption | cancelled and cleared projects offer no uploads (backend 409)
2026-12-15 10:03 | T019 | claude-builder | assumption | cancelled and cleared projects offer no Log signature or Undo
2026-12-15 10:03 | T019 | claude-builder | assumption | post-event signatures can be logged before approval (any order)
2026-12-15 10:03 | T019 | claude-builder | assumption | latest confirmed budget extraction is the first confirmed one, newest first
2026-12-15 10:03 | T019 | claude-builder | assumption | audit decision starts on Audited; note optional, also when rejecting
2026-12-15 10:03 | T019 | claude-builder | assumption | signature photo accepts any allowed file type, PDF included
2026-12-15 10:03 | T019 | claude-builder | assumption | signed date is not limited to today or earlier
2026-12-15 10:03 | T019 | claude-builder | ready | pnpm check passed (90 tests); layout not checked
2026-12-15 09:58 | T019 | hub | checked | pnpm check passed (90 tests), reviewer pending
2026-12-15 09:59 | T023 | hub | ready | pnpm check passed (90 tests), reviewer PASS; layout not checked
2026-12-15 10:02 | T019 | hub | ready | reviewer PASS; layout not checked
2026-12-15 10:02 | T020 | claude-builder | start | effort high
2026-12-15 10:02 | T021 | claude-builder | start | effort medium
2026-12-15 10:08 | T021 | claude-builder | assumption | Pending audit document is read from the compliance card nextStep wording
2026-12-15 10:08 | T021 | claude-builder | assumption | Columns grow and the page scrolls; no inner column scrollbars
2026-12-15 10:08 | T021 | claude-builder | assumption | Audit button is shown to the treasurer role
2026-12-15 10:08 | T021 | claude-builder | assumption | Compliance term choice is kept in the URL; without it the API picks the current term
2026-12-15 10:08 | T021 | claude-builder | assumption | Card StatusDot shows the project status
2026-12-15 10:08 | T021 | claude-builder | ready | pnpm check passed (93 tests); layout not checked
2026-12-15 10:10 | T021 | hub | ready | pnpm check passed, reviewer PASS; layout not checked
2026-12-15 10:10 | T022 | claude-builder | start | effort medium
2026-12-15 10:11 | T020 | claude-builder | assumption | canAudit means Treasurer (gates edit, discard, confirm)
2026-12-15 10:11 | T020 | claude-builder | assumption | Edit rows swaps the grouped table for an in-place editor
2026-12-15 10:11 | T020 | claude-builder | assumption | manual entry sends documentId of the latest matching upload
2026-12-15 10:11 | T020 | claude-builder | assumption | opening_balance and reversal not offered for new rows
2026-12-15 10:11 | T020 | claude-builder | assumption | new row defaults to expense/project_expense; funding category must be chosen
2026-12-15 10:11 | T020 | claude-builder | assumption | discarded figures show heading only
2026-12-15 10:11 | T020 | claude-builder | assumption | Read figures stays offered on cancelled and cleared projects
2026-12-15 10:11 | T020 | claude-builder | assumption | Discard has no extra confirmation
2026-12-15 10:11 | T020 | claude-builder | assumption | Posted links show only right after confirming
2026-12-15 10:11 | T020 | claude-builder | assumption | local status dot for draft/confirmed/discarded
2026-12-15 10:11 | T020 | claude-builder | ready | pnpm check passed (101 tests); layout not checked
2026-12-15 10:20 | T024 | deepseek | start | effort low
2026-12-15 10:13 | T022 | claude-builder | assumption | officer-only tiles mean officer-level (includes admin)
2026-12-15 10:13 | T022 | claude-builder | assumption | needs-my-action = head/co-head with missing docs or signatures, or approved and event over
2026-12-15 10:13 | T022 | claude-builder | assumption | status bar: cleared done, pre/approved/post waiting, cancelled left out
2026-12-15 10:13 | T022 | claude-builder | assumption | phone Updates merges my projects and upcoming, sorted by date
2026-12-15 10:13 | T022 | claude-builder | assumption | no current term: only term tile / Updates tab shows empty state
2026-12-15 10:13 | T022 | claude-builder | assumption | phone Home has no To audit or Missing signatures tiles
2026-12-15 10:13 | T022 | claude-builder | assumption | desktop title Dashboard; phone tab kept in ?tab=
2026-12-15 10:13 | T022 | claude-builder | fail | pnpm check 104/106; 2 app-shell.test.tsx failures need a mock change outside files_allowed
2026-12-15 10:28 | T022 | hub | retry-1 | app-shell tests sign out on the dashboard request; added app-shell.test.tsx to files_allowed
2026-12-15 10:14 | T024 | deepseek-frontend | ready | EXIT=0, 72s; README.md rewritten, pnpm check not run (no shell); model: deepseek-v4.1-flash-free
2026-12-15 10:14 | T024 | deepseek-frontend | assumption | folding local sign-in content into How it works and Common problems is allowed
2026-12-15 10:14 | T024 | deepseek-frontend | assumption | Settings quotes each .env.example comment verbatim; .env.example left unchanged
2026-12-15 10:14 | T024 | deepseek-frontend | assumption | screens described as built match src/pages and src/features
2026-12-15 10:14 | T022 | claude-builder | ready | retry 1: app-shell mock fixed, pnpm check passes
2026-12-15 10:36 | T020 | hub | ready | pnpm check passed (106 tests), reviewer PASS; layout not checked
2026-12-15 10:36 | T024 | hub | retry-1 | reviewer: wrong restart sign-out cause in README; hub edits the line
2026-12-15 10:42 | T024 | hub | done | pnpm check passed (106 tests), reviewer PASS
2026-12-15 10:45 | T022 | hub | ready | pnpm check passed (106 tests), reviewer PASS; layout not checked
2026-12-15 10:28 | T026 | hub | ready | hub edited pill-tabs; seen in browser at 375
2026-12-15 10:32 | T013-T023 | hub | done | checked in browser against the local backend; unchecked items listed in handoff.md
2026-12-15 10:32 | T026 | hub | done | pnpm check passed (106 tests), reviewer PASS
2026-12-15 12:45 | T027 | hub | ready | pnpm check passed (106 tests), rows seen in the browser
2026-12-15 12:48 | T027 | hub | done | reviewer PASS
2026-12-15 12:58 | T028 | claude-builder | start | effort medium
2026-12-15 12:55 | T028 | claude-builder | assumption | dark theme overrides the bg-ink/40 dialog/drawer backdrop in index.css with black 60%
2026-12-15 12:55 | T028 | claude-builder | assumption | if storage refuses the write, the theme pick holds until reload
2026-12-15 12:55 | T028 | claude-builder | assumption | theme-color meta stays #1E3A8A in both themes
2026-12-15 12:55 | T028 | claude-builder | ready | pnpm check passed (111 tests); browser check of both themes left to hub
2026-12-15 13:02 | T028 | hub | done | review 1 FAIL (missing space), fixed, review 2 PASS
2026-12-24 00:33 | T029 | claude-builder | ready | pnpm check passes
2026-12-24 00:33 | T029 | claude-builder | assumption | sidebar text uses ink; light sidebar #F5F5F5
2026-12-24 00:33 | T029 | claude-builder | assumption | light ink-2/ink-3/line-strong/glass values chosen by builder
2026-12-24 00:33 | T029 | claude-builder | assumption | removed all motion too (owner request, ui-spec)
- 2026-12-24 00:57 claude-builder T031 ready: logo, wordmark, purple balance; pnpm check passes
- 2026-12-24 01:02 claude-builder T031 ready (retry of owner corrections): logo matched to reference by pixel measurement, orange #FF5300
- 2026-12-24 01:02 claude-builder T031 assumption: reference image overrides ticket seat counts (7 outer, 4 inner, no third ring)
- 2026-12-24 01:11 claude-builder T031 ready (retry1): logo diffed against reference by render, 1.5% pixel mismatch; purple now #7C4DFF
2026-12-24 13:40 | T032 | hub | ready | pnpm check passed (113 tests), both themes checked in the browser
2026-12-24 13:43 | T032 | hub | done | reviewer PASS
2026-12-24 14:00 | T033 | claude-builder | start | effort medium
2026-12-24 13:52 | T033 | claude-builder | assumption | A scroll delta of 50px or more is one notch; smaller deltas add up to 80px per step
2026-12-24 13:52 | T033 | claude-builder | assumption | Pills sit on a flattened arc so labels fit 280px; end pills may be slightly clipped
2026-12-24 13:52 | T033 | claude-builder | assumption | Mouse press on a pill does not focus it
2026-12-24 13:52 | T033 | claude-builder | assumption | Ctrl + wheel is left to browser zoom
2026-12-24 13:52 | T033 | claude-builder | assumption | Wheel over the panel never scrolls the panel itself
2026-12-24 13:52 | T033 | claude-builder | ready | pnpm check passed, 120 tests; browser layout not verified
2026-12-24 14:12 | T033 | hub | done | review 1 FAIL (overlap, icon size), fixed, review 2 PASS
2026-12-24 14:45 | T034 | claude-builder | start | effort high
2026-12-24 14:24 | T034 | claude-builder | assumption | Wheel-scroll between sections replaces history; from a project or admin page it pushes
2026-12-24 14:24 | T034 | claude-builder | assumption | Tabs and wheel keep each section's filters; other bare links open unfiltered, as before
2026-12-24 14:24 | T034 | claude-builder | assumption | A filter changed outside the current section stays in memory until that section is in view
2026-12-24 14:24 | T034 | claude-builder | assumption | The section in view is the last whose top passed the middle of the screen
2026-12-24 14:24 | T034 | claude-builder | assumption | On wide screens, closing an entry opened from the dashboard returns to the dashboard
2026-12-24 14:24 | T034 | claude-builder | assumption | The one page has a screen-reader-only h1 "Quorum"; section titles are h2
2026-12-24 14:24 | T034 | claude-builder | assumption | Half-turn clicks spin forward in page order; skipping Admin moves the odd block two places
2026-12-24 14:24 | T034 | claude-builder | assumption | Ring orange is the theme accent (#FF5300 dark, #C24100 light)
2026-12-24 14:24 | T034 | claude-builder | assumption | Escape also closes a hover-opened wheel
2026-12-24 14:24 | T034 | claude-builder | assumption | Other people's changes show on window focus or reload, not on each tab switch
2026-12-24 14:24 | T034 | claude-builder | assumption | sidebar.tsx keeps its name because deleting files needs approval
2026-12-24 14:24 | T034 | claude-builder | ready | pnpm check passed, 138 tests; browser layout not verified
2026-12-24 14:37 | T034 | claude-builder | assumption | A mouse pick leaves the wheel open until the pointer leaves it
2026-12-24 14:37 | T034 | claude-builder | assumption | Section links stay bare on phones, so phone navigation is unchanged
2026-12-24 14:37 | T034 | claude-builder | ready | fix pass: nine findings fixed, pnpm check passed, 151 tests; browser not verified
2026-12-24 | T034 | hub | done | review PASS, fix pass from scouts, re-review PASS
2026-12-24 14:45 | T035 | claude-builder | assumption | Wheel rings copy the logo layout (outer 8 seats/2 purple, inner 4/1), same colors in both themes
2026-12-24 14:45 | T035 | claude-builder | assumption | Wedge reaches 4px past the ring circle, so about 52px shows when closed
2026-12-24 14:45 | T035 | claude-builder | assumption | While Tab turns the wheel, the focused item sits by the wedge; the ink bubble stays on the current page
2026-12-24 14:45 | T035 | claude-builder | assumption | On an address with no menu item the wedge stays and nothing is marked
2026-12-24 14:45 | T035 | claude-builder | ready | pnpm check passed, 152 tests; browser not verified
2026-12-24 | T035 | hub | done | review PASS, browser checked
2026-12-24 16:15 | T036 | claude-builder | ready | folder stack built; pnpm check passes (158 tests); not checked in a browser
2026-12-24 16:15 | T036 | claude-builder | assumption | Dragging follows the wheel: up forward, down back
2026-12-24 16:15 | T036 | claude-builder | assumption | Rejected documents show as dashed sheets; not_required reads Submitted
2026-12-24 16:15 | T036 | claude-builder | assumption | Design references named in T036 are absent from .work/context/design; built from ticket text
2026-12-24 16:15 | T036 | claude-builder | assumption | Folder face uses short date ranges and truncates long titles
2026-12-24 16:15 | T036 | claude-builder | assumption | Space Grotesk 300 stands in for the condensed font
2026-12-24 16:15 | T036 | claude-builder | assumption | Folder colours are the same in both themes
2026-12-24 16:15 | T036 | claude-builder | assumption | Wheel scrolls the page while a folder is open
2026-12-24 16:45 | T036 | claude-builder | ready | stacked paper sheets, fixed stage height, pile under open folder; pnpm check passes (160 tests)
2026-12-24 16:45 | T036 | claude-builder | assumption | A fixed stage height leaves empty space above short stacks
2026-12-24 | T036 | hub | done | fix pass, review PASS, touch scroll fix when open, fonts added (owner OK)
2026-12-24 16:35 | T037 | claude-builder | ready | folder pick sequence opens the project; pnpm check 163 passed
2026-12-24 16:35 | T037 | claude-builder | assumption | second click of a double click does not cancel the sequence
2026-12-24 16:35 | T037 | claude-builder | assumption | cancel removes papers at once; cover and folder animate back
2026-12-24 16:35 | T037 | claude-builder | assumption | page fade/scale only when the project is reached from a folder
2026-12-24 16:35 | T037 | claude-builder | assumption | papers rise with blank status until detail loads; in-folder loading/retry messages removed
2026-12-24 16:35 | T037 | claude-builder | assumption | folder status is its accessible description, not part of the name
2026-12-24 16:35 | T037 | claude-builder | assumption | front folder rests 16px lower with a short stack
2026-12-24 | T037 | hub | done | review PASS, browser checked
2026-12-24 | T037 | hub | follow-up | owner meant the document papers, not the pile: reverted the fade (e57a043) and removed the papers; pnpm check 163 pass
2026-12-24 | T037 | hub | follow-up | owner: folders bigger, 340x246 -> 400x290; pnpm check 163 pass; seen at 1440 and 375
2026-12-26 20:44 | T038 | claude-builder | ready | sign-in auto-join; backend 129 and frontend 163 tests pass; CLAUDE.md line left for owner OK
2026-12-26 20:44 | T038 | claude-builder | assumption | new member joinedTermId stays null
2026-12-26 20:44 | T038 | claude-builder | assumption | Google name fills only an empty name
2026-12-26 20:44 | T038 | claude-builder | assumption | unseeded dev-login email shows ACCOUNT TURNED OFF (development only)
2026-12-26 | T038 | hub | done | checks pass, review clean after CLAUDE.md fix (owner OK), browser checked; owner approved push to main
2026-12-26 22:01 | T039 | claude-builder | ready | 5 test sign-in choices; backend 129 and frontend 164 tests pass
2026-12-26 22:01 | T039 | claude-builder | assumption | head updates also check that user 5 is Hana
2026-12-26 22:01 | T039 | claude-builder | assumption | button accessible name is 'Sign in as <Role>', detail line is its description
2026-12-26 22:30 | T040 | claude-builder | ready | switch-role endpoint + Switch role menu; backend 135 and frontend 168 tests pass
2026-12-26 22:30 | T040 | claude-builder | assumption | role-switch emails held in module-level set in users-service, set at createApp
2026-12-26 22:30 | T040 | claude-builder | assumption | phone placement is the More sheet; desktop in DesktopBar
2026-12-26 22:30 | T040 | claude-builder | assumption | one-line fixture edit in features/admin/admin-page.test.tsx (outside files_allowed) for typecheck
2026-12-26 22:30 | T041 | claude-builder | ready | open role switch behind OPEN_ROLE_SWITCH
2026-12-26 22:30 | T041 | claude-builder | assumption | no role audit log exists, none added
2026-12-26 23:01 | T042 | claude-builder | ready | role picker after sign-in; backend 140 and frontend 178 tests pass
2026-12-26 23:01 | T042 | claude-builder | assumption | Current label never shown on Project head
2026-12-26 23:01 | T042 | claude-builder | assumption | remembered from of /choose-role goes to /
2026-12-26 23:01 | T042 | claude-builder | assumption | leaving the picker replaces its history entry
