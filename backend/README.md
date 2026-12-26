# Quorum backend

## Run it

Run these commands from `backend/` with Node.js 22+ and pnpm.

```powershell
pnpm install
Copy-Item .env.example .env
pnpm db:setup
pnpm dev
```

The API listens on port 3001 by default. `GET /api/health` returns `{"ok":true}`.
See `.env.example` for the settings. An empty `DATABASE_URL` selects PGlite at
`PGLITE_DIR`. Set `DATABASE_URL` to use PostgreSQL.

Run the seeded setup on a fresh local database. The sample seed resets the
ledger balance to the sample opening balance. Use `pnpm db:setup --no-seed` to
apply only the schema. Production setup requires `--no-seed` and production
configuration requires a `SESSION_SECRET` of at least 32 characters.

Use `pnpm build` to compile to `dist/` and `pnpm start` to run the compiled API.

## Budget templates

Download the budget or liquidation workbook from `/api/templates/budget.xlsx`
or `/api/templates/liquidation.xlsx`. In the `Quorum` sheet, replace the three
examples with your rows and keep the header
`type, particular, category, quantity, unit_price`. Use the dropdowns to select
a type and category. Enter quantity as a number and unit price in pesos, such as
`150.50`. Use `returned` only in a liquidation to record unspent cash returned.

Upload the filled workbook, or a CSV with the same header, as a project document
and create an extraction draft from it. For PDFs, enter the rows manually. The
Treasurer reviews the rows and any import warnings before confirming.

## Settings

Set `STORAGE_DRIVER=local` to save uploads to `UPLOAD_DIR`, which defaults to
`./uploads` relative to the backend's working directory. The backend creates
the directories as needed. Give the backend write access to that folder and
keep it outside any directory your web server serves directly.

Set `STORAGE_DRIVER=r2` to use Cloudflare R2. Create a private bucket in the
Cloudflare dashboard and leave public access disabled. Under R2's API token
settings, create credentials with object read and write access to that bucket.
Set these values in the backend environment and restart the backend.

- `R2_ACCOUNT_ID` is the Cloudflare account ID shown in the dashboard.
- `R2_ACCESS_KEY_ID` and `R2_SECRET_ACCESS_KEY` come from the R2 credentials.
- `R2_BUCKET` is the bucket name. It defaults to `quorum-files`.

Clients download files through the Quorum API using their session cookie.

## Set up Google sign-in

1. Open [Google Cloud Console](https://console.cloud.google.com/) and select or
   create a project.
2. Open Google Auth Platform and configure the consent screen with the app name,
   support email, and audience. If the app uses an external audience in Testing
   status, add the XU accounts that should be able to test it under **Test users**.
3. Under **Clients**, choose **Create client** and select **Web application**.
4. Under **Authorized JavaScript origins**, add the frontend origin, such as
   `http://localhost:5174`. Add the HTTPS frontend origin for the deployed app.
5. Copy the client ID into `GOOGLE_CLIENT_ID` in the backend environment and use
   the same client ID in the frontend's Google sign-in configuration. Restart
   the backend after changing its environment.

Sign-in requires a verified `my.xu.edu.ph` or `xu.edu.ph` address. Nobody has to
be added first: a new XU Google account joins the roster as a plain member on its
first sign-in. An account an admin has deactivated is refused. Use `ADMIN_EMAILS`
to list the XU emails that should join as admins and officers instead.

## Sign in locally without Google

Set `DEV_LOGIN=true` in the local backend environment and restart the API. Send
`POST /api/auth/dev-login` with `Content-Type: application/json`, `X-Quorum: 1`,
and a JSON body containing `email`. Use an active roster email from the development
seed or an XU address configured in `ADMIN_EMAILS`. Unlike Google sign-in, this
route never adds members. The API sets the session cookie on a successful
response. The route is available only outside production.

The sign-in page offers five test choices from the seed: Member, Project head,
Treasurer, Officer and Admin (emails in `../sql/README.md`).

## Switch role (testing)

Set `ROLE_SWITCH_EMAILS` on the Render backend to your own XU email (comma list for
more than one). Those signed-in users get `canSwitchRole: true` and a Switch role
menu, and `POST /api/auth/switch-role` with `{ "role": "member" | "treasurer" | "officer" | "admin" }`
sets their own roles (`admin` also gives `officer`). Nobody else can, admins
included. Empty means the feature is off.

### Open role switch (temporary)

`OPEN_ROLE_SWITCH=true` lets every active signed-in XU user use the same menu and
route, so org mates can pick their own role after signing in with Google. Warning:
this lets ANY signed-in user make themselves Admin or Treasurer. Turn it off (unset
it or set `false`) once everyone has the role they need; then only
`ROLE_SWITCH_EMAILS` can switch. Default is off. Inactive users are still refused,
and nobody can change another user. Role switches are not written to the edit log
(that log is per project).

## API

Authenticated endpoints use the session cookie. Send `X-Quorum: 1` with every `POST`, `PUT`, `PATCH`, and `DELETE`.

- `GET /api/health` checks whether the API is running without requiring sign-in.
- `POST /api/auth/google` signs in with a Google ID token in `credential`; a new XU account joins as a member.
- `POST /api/auth/switch-role` changes the caller own role; only emails in `ROLE_SWITCH_EMAILS` (or anyone active when `OPEN_ROLE_SWITCH=true`), otherwise `403`.
- `POST /api/auth/dev-login` signs a roster user in by `email` when development sign-in is enabled outside production.
- `GET /api/auth/me` returns the signed-in user.
- `POST /api/auth/logout` clears the session cookie.
- `GET /api/users?q&role&active&page&pageSize` lists roster users for officers, treasurers, and admins.
- `GET /api/users/options` lists active roster users for any signed-in user.
- `POST /api/users` adds a roster user as an admin.
- `PATCH /api/users/:id` updates a roster user as an admin.
- `GET /api/terms` lists academic terms newest first for any signed-in user.
- `GET /api/terms/current` returns the current term or `null` for any signed-in user.
- `POST /api/terms` creates an academic term as an admin.
- `PATCH /api/terms/:id` updates an academic term as an admin.
- `GET /api/projects` lists projects for signed-in users. Filter with `termId`, `status` (comma-separated), `q`, or `headId` and paginate with `page` and `pageSize`.
- `POST /api/projects` creates a draft as an officer, treasurer, or admin. Omit `termId` to use the current term.
- `GET /api/projects/:id` returns project detail, including document slots, signatures, reserve, checklist, and extractions newest first. A Student Agreement file reference requires officer-level or project head access.
- `PATCH /api/projects/:id` updates narrative fields and dates as an officer-level user or a project head or co-head.
- `GET /api/projects/:id/edit-logs` lists changes newest first and supports `page` and `pageSize`.
- `PATCH /api/projects/:id/heads` assigns the head and co-head as an officer-level user. Use `null` to clear an assignment.
- `POST /api/projects/:id/start-post-event` moves an approved project to post-event as an officer-level user or a project head or co-head.
- `POST /api/projects/:id/cancel` accepts a `reason` from officer-level users and releases the project's active reserve. Cleared projects reject cancellation.
- `POST /api/projects/:id/documents` accepts multipart `file` (up to 10 MB) and `docType` from an officer-level user or a project head or co-head. The pre-event slots are `project_proposal`, `budget_proposal`, and `student_agreement`. The post-event slots are `liquidation_report`, `documentation_report`, and `evaluation`. Post-event uploads require an approved or post-event project. Cleared and cancelled projects reject uploads. Each upload creates a version and preserves earlier versions, including locked ones.
- `GET /api/projects/:id/documents` returns all versions newest first. Use `docType` to filter by slot. Signed-in users without Student Agreement file access receive `file: null` for every Student Agreement version.
- `POST /api/documents/:id/audit` lets treasurers audit or reject the latest budget proposal or liquidation report. Send `decision` and optionally `note`. An audited budget proposal also requires `reserveCentavos` and creates or updates the active reserve.
- `PUT /api/projects/:id/signatures/:package/:signatory` logs a signature as a project editor. Send `signedOn` and optionally `photoFileId` as JSON, or send multipart fields with an optional `photo` file. Completing the package locks its latest documents covered by sign-off.
- `DELETE /api/projects/:id/signatures/:package/:signatory` undoes a signature as a project editor before clearance.
- `GET /api/compliance?termId` returns the five board columns, checklist progress, and next steps to signed-in users. Omit `termId` to use the current term.
- `POST /api/files` accepts a multipart `file` up to 10 MB from an officer-level user or a project head or co-head.
- `GET /api/files/:id` streams a file for signed-in users. Student Agreements require officer-level access or head or co-head access to the associated project.
- `GET /api/templates/budget.xlsx` downloads the budget template.
- `GET /api/templates/liquidation.xlsx` downloads the liquidation template.
- `POST /api/documents/:id/extractions` creates an extraction draft with the requested `kind` from an uploaded workbook or CSV.
- `POST /api/projects/:id/extractions` creates a manual extraction draft from `kind`, `rows`, and an optional `documentId`.
- `GET /api/extractions/:id` returns an extraction and its totals.
- `PATCH /api/extractions/:id` replaces the rows in a draft as a treasurer.
- `POST /api/extractions/:id/discard` discards a draft as a treasurer.
- `POST /api/extractions/:id/confirm` confirms a draft as a treasurer using `occurredOn`. Liquidation confirmation also posts ledger entries and releases the active reserve.
- `GET /api/ledger/summary` returns the live balance, active reserves, available balance, entry count, and latest posting time for signed-in users.
- `GET /api/ledger/entries` lists newest entries first. Filter by `q` (description, project title, or line particular), `type`, `category`, `projectId`, `termId`, `from`, and `to`. Paginate with `page` and `pageSize`.
- `GET /api/ledger/entries/:id` returns an entry's itemized lines, receipts, creator, and extraction ID.
- `POST /api/ledger/entries` posts a manual addition or deduction as a treasurer. With lines, the amount is the sum of the rounded line totals. Supply a positive `amountCentavos` when there are no lines.
- `POST /api/ledger/entries/:id/reverse` posts a compensating entry as a treasurer. Include a `reason`. Each original entry can be reversed once.
- `GET /api/dashboard` returns the ledger summary, current term, project status and compliance counts, five latest ledger entries, active project assignments, and up to five upcoming projects using the Asia/Manila date.

Call `postEntries(q, inputs)` with the transaction handle from `db.tx` when a workflow posts entries alongside other writes. Supply `createdById` and `confirmedById` for each input. Posting locks the balance row and appends entries in input order. A deduction can take the balance below zero.

## Test it

```powershell
pnpm check
```

This runs `pnpm lint`, `pnpm typecheck`, `pnpm test`, and `pnpm build` in order, then loads the built app in Node.
The tests use fresh in-memory PGlite databases. Run `pnpm test test/smoke.test.ts`
to check the API with all five sample users from the SQL seed.

## Files

- `src/app.ts` creates the Express app with an injected database.
- `src/server.ts` starts the API using `src/config.ts`.
- `src/db/` contains the database adapters and schema setup.
- `src/routes/` mounts the API routes and `src/controllers/` handles requests.
- `src/middlewares/` contains authentication, role guards, CSRF protection, and error handling.
- `src/lib/` contains Google verification, sessions, permissions, and application errors.
- `src/services/` contains roster, sign-in, term, file, project, and status logic.
- `src/scripts/db-setup.ts` applies the SQL files from `../sql/`.
- `test/` contains Vitest and Supertest tests and their fixtures.
