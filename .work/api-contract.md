v0 — 2026-12-15 — first contract, written with the owner's interview answers (plan.md). Tables: `sql/schema.sql`.

# Quorum API contract

## Conventions
- Base path `/api`. JSON in and out, camelCase keys. Dates `YYYY-MM-DD`, times ISO 8601 UTC.
- Money: integer centavos, keys end in `Centavos` (₱1,234.50 = `123450`). Currency PHP only. Never floats.
- Dev: Vite proxies `/api` to the backend (`http://localhost:3001`), so the browser sees one origin.
- Auth: httpOnly cookie `quorum_session` (signed JWT HS256, `SESSION_SECRET`, 7 days, `SameSite=Lax`; `Secure` in production). Payload `{ sub: userId }` only; roles are re-read from the database on every request.
- CSRF: every POST/PUT/PATCH/DELETE must send header `X-Quorum: 1`; otherwise `403 CSRF`.
- Lists: `?page=1&pageSize=25` (max 100) → `{ items: T[], page, pageSize, total }`.
- Errors: `{ "error": { "code": string, "message": string, "fields"?: { [field]: string } } }`
  | status | code |
  |---|---|
  | 400 | VALIDATION (with `fields`) |
  | 401 | UNAUTHENTICATED |
  | 403 | FORBIDDEN, NOT_ON_ROSTER, WRONG_DOMAIN, CSRF |
  | 404 | NOT_FOUND |
  | 409 | CONFLICT (locked document, already confirmed, already reversed, last admin) |
  | 413 | FILE_TOO_LARGE (> 10 MB) |
  | 415 | UNSUPPORTED_TYPE |
- Validation with zod on every body and query.

## Roles and permissions
- Org roles (a user can have several): `admin`, `treasurer`, `officer`, `member`.
- **officer-level** = has `admin`, `treasurer` or `officer`.
- **project head** = the project's `headId` or `coHeadId` (any role, even `member`).
- **editor of a project** = officer-level OR project head.
- Every signed-in, active roster user can read everything, except Student Agreement Form files (below).
- Student Agreement Form (`docType = student_agreement`) metadata is visible to all; its **file** only to officer-level and that project's heads. Others get 403 FORBIDDEN on the file.

| Action | Who |
|---|---|
| Manage roster, terms | admin |
| Create project, assign heads, cancel project | officer-level |
| Edit project narrative fields, upload documents, log/undo signatures, start post-event, create extraction draft | editor of the project |
| Audit/reject documents, edit/confirm/discard extractions, add/reverse ledger entries | treasurer |
| Read ledger, projects, documents, compliance, dashboard | any active roster user |

## Shared types
```ts
type Role = 'admin' | 'treasurer' | 'officer' | 'member';
type User = { id: number; email: string; name: string; roles: Role[]; joinedTermId: number | null; active: boolean; lastLoginAt: string | null; canSwitchRole: boolean };
type UserRef = { id: number; name: string; email: string };
type Term = { id: number; label: string; startsOn: string | null; endsOn: string | null; isCurrent: boolean };
type ProjectStatus = 'draft' | 'pre_event' | 'approved' | 'post_event' | 'cleared' | 'cancelled';
type Stage = 'pre' | 'post';
type DocType = 'project_proposal' | 'budget_proposal' | 'student_agreement'   // pre
             | 'liquidation_report' | 'documentation_report' | 'evaluation';  // post
type AuditStatus = 'not_required' | 'pending' | 'audited' | 'rejected';
type Signatory = 'president' | 'moderator' | 'osa_coordinator';
type FileRef = { id: string; name: string; mime: string; sizeBytes: number; url: string };   // url = /api/files/:id
type ProjectCard = { id: number; title: string; term: Term; venue: string; startsOn: string | null; endsOn: string | null;
  status: ProjectStatus; head: UserRef | null; coHead: UserRef | null;
  progress: { preDocs: number; preDocsTotal: 3; postDocs: number; postDocsTotal: 3; signaturesPre: number; signaturesPost: number } };
type Document = { id: number; projectId: number; stage: Stage; docType: DocType; version: number; file: FileRef | null; // null when hidden
  uploadedBy: UserRef; uploadedAt: string; auditStatus: AuditStatus; auditedBy: UserRef | null; auditedAt: string | null;
  auditNote: string; locked: boolean; superseded: boolean };
type Signature = { package: Stage; signatory: Signatory; signedOn: string; photo: FileRef | null; loggedBy: UserRef; loggedAt: string };
type Reserve = { amountCentavos: number; status: 'active' | 'released'; createdAt: string; releasedAt: string | null; releasedReason: 'liquidated' | 'cancelled' | null };
type ChecklistItem = { key: string; label: string; done: boolean };
type EditLog = { id: number; editorName: string; note: string; changes: Record<string, { from: unknown; to: unknown }>; createdAt: string };
type LedgerCategory = 'opening_balance' | 'dues' | 'fundraising' | 'grant' | 'participant_counterpart' | 'sponsorship'
  | 'returned_cash' | 'project_expense' | 'equipment' | 'fees' | 'reversal' | 'other';
type LedgerEntry = { id: number; entryType: 'addition' | 'deduction'; amountCentavos: number; category: LedgerCategory;
  description: string; occurredOn: string; project: { id: number; title: string } | null; lineCount: number;
  hasReceipt: boolean; balanceBeforeCentavos: number; balanceAfterCentavos: number;
  reversesEntryId: number | null; reversedByEntryId: number | null; confirmedBy: UserRef; confirmedAt: string };
type LedgerLine = { position: number; particular: string; quantity: string /* "2.00" */; unitPriceCentavos: number; amountCentavos: number; receipt: FileRef | null };
type ExtractionRow = { type: 'funding' | 'expense' | 'returned'; particular: string; category: LedgerCategory;
  quantity: string; unitPriceCentavos: number; amountCentavos: number };
type Extraction = { id: number; projectId: number; documentId: number | null; kind: 'budget' | 'liquidation';
  status: 'draft' | 'confirmed' | 'discarded'; rows: ExtractionRow[]; warnings: string[];
  totals: { fundingCentavos: number; expenseCentavos: number; returnedCentavos: number };
  createdBy: UserRef; createdAt: string; confirmedBy: UserRef | null; confirmedAt: string | null };
```

## Auth
- `POST /api/auth/google` `{ credential }` (Google Identity Services ID token) → `200 { user: User }` + sets cookie.
  Verify with `google-auth-library` against `GOOGLE_CLIENT_ID`; `email_verified` must be true.
  Email domain must be `my.xu.edu.ph` or `xu.edu.ph` → else `403 WRONG_DOMAIN`.
  An email with no roster row is added on first Google sign-in with roles `{member}` (owner request 2026-12-26). A deactivated row (`active=false`) → `403 NOT_ON_ROSTER`. Emails in `ADMIN_EMAILS` (comma list) are auto-added with roles `{admin, officer}` on first sign-in.
  On success: store `googleSub` (first time), update `name` if empty, set `lastLoginAt`.
- `POST /api/auth/dev-login` `{ email }` → same as google, no token. Exists only when `DEV_LOGIN=true` AND `NODE_ENV !== 'production'`; otherwise the route is not registered (404). Domain rules still apply, and dev login never adds members: an unknown email → `403 NOT_ON_ROSTER` (`ADMIN_EMAILS` still bootstrap).
- `POST /api/auth/switch-role` `{ role: 'member' | 'treasurer' | 'officer' | 'admin' }` → `200 { user: User }` (owner request 2026-12-26, for testing each role on the live site). Signed-in user only. The caller's email (lowercased) must be in `ROLE_SWITCH_EMAILS` (comma list, empty by default) → else `403 FORBIDDEN`. Sets the caller's own stored roles: `member` → `{member}`, `treasurer` → `{treasurer}`, `officer` → `{officer}`, `admin` → `{admin, officer}`. Only the caller's own row ever changes. `ROLE_SWITCH_EMAILS` is also honoured only for `active` users. If `OPEN_ROLE_SWITCH=true` (env, default false; owner request 2026-12-26, so org mates can pick their own role) every active signed-in user passes that check and `canSwitchRole` is true for everyone; `ROLE_SWITCH_EMAILS` still works when it is false. Not an admin-level route: it works whatever role the caller currently has, so a caller can always switch back.
- `GET /api/auth/me` → `200 { user: User }` or `401`.
- `POST /api/auth/logout` → `204`, clears cookie.
- A user set `active=false` gets `401` on the next request.

## Roster and terms (admin)
- `GET /api/users?q&role&active` (officer-level) → list of `User`.
- `GET /api/users/options` (any user) → `UserRef[]` of active users (for head pickers).
- `POST /api/users` `{ email, name?, roles, joinedTermId? }` → `201 User`. Email lowercased; domain rule applies; duplicate → 409.
- `PATCH /api/users/:id` `{ name?, roles?, active?, joinedTermId? }` → `User`. Removing `admin` from (or deactivating) the last active admin → `409 CONFLICT`.
- `GET /api/terms` (any user) → `Term[]` newest first. `GET /api/terms/current` → `Term | null`.
- `POST /api/terms` `{ label, startsOn?, endsOn?, isCurrent? }` → `201 Term`. `PATCH /api/terms/:id` same fields. Setting `isCurrent: true` unsets the others in one transaction.

## Projects
- `GET /api/projects?termId&status&q&headId&page&pageSize` → list of `ProjectCard`. `status` takes one status or a comma list. `q` matches title, venue, description (case-insensitive). Sorted `startsOn desc nulls last, id desc`.
- `POST /api/projects` (officer-level) `{ title, termId?, description?, venue?, startsOn?, endsOn?, headId?, coHeadId? }` → `201 ProjectDetail`. `termId` defaults to the current term (none → 400). Status starts `draft`.
- `GET /api/projects/:id` → `ProjectDetail`:
  `ProjectCard & { description, executionNotes, budgetGapNotes, createdBy: UserRef, createdAt, updatedAt,
   documents: { pre: Record<'project_proposal'|'budget_proposal'|'student_agreement', Document | null>, post: Record<'liquidation_report'|'documentation_report'|'evaluation', Document | null> },  // latest version per slot
   signatures: Signature[], reserve: Reserve | null, checklist: { pre: ChecklistItem[], post: ChecklistItem[] },
   extractions: Extraction[] /* newest first */, ledgerEntryIds: number[], canEdit: boolean, canAudit: boolean }`
- `PATCH /api/projects/:id` (editor) `{ title?, description?, venue?, startsOn?, endsOn?, executionNotes?, budgetGapNotes? }` → `ProjectDetail`. Writes one `EditLog` with changed fields only (no-op saves write nothing). Cancelled projects → 409.
- `PATCH /api/projects/:id/heads` (officer-level) `{ headId: number|null, coHeadId: number|null }` → `ProjectDetail` + EditLog.
- `POST /api/projects/:id/cancel` (officer-level) `{ reason }` → `ProjectDetail`. Not allowed when `cleared` (409). Releases an active reserve with reason `cancelled`. EditLog.
- `POST /api/projects/:id/start-post-event` (editor) → only from `approved` (else 409) → status `post_event`. EditLog.
- `GET /api/projects/:id/edit-logs?page` → list of `EditLog`, newest first.

## Files and documents
- Allowed types: `application/pdf`, `.xlsx` (`application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`), `text/csv`, `image/jpeg`, `image/png`. Check extension AND magic bytes (CSV: text). Max 10 MB (`413`). Else `415`.
- Storage: `STORAGE_DRIVER=local` (dev, `UPLOAD_DIR`) or `r2` (Cloudflare R2 via S3 API). Key `yyyy/mm/<uuid>.<ext>`. Bucket is private; bytes always go through the backend.
- `POST /api/files` multipart `file` (officer-level or any project head) → `201 FileRef`. Used for receipts and signed-page photos.
- `GET /api/files/:id` → streams the file with `Content-Type` and `Content-Disposition: inline; filename="..."`. Student Agreement rule applies (403).
- `POST /api/projects/:id/documents` (editor) multipart `file`, `docType` → `201 Document`.
  `stage` follows `docType`. `version` = previous + 1; the previous version gets `supersededAt`.
  Uploading over a **locked** latest version is allowed (a correction) and keeps the old one visible as history; uploading over an unlocked one just supersedes it.
  `auditStatus`: `pending` for `budget_proposal` and `liquidation_report`, else `not_required`.
  First upload moves a `draft` project to `pre_event`. Post-stage uploads need status `approved` or `post_event` (else 409); a post upload from `approved` moves it to `post_event`. Cancelled/cleared → 409. EditLog `"UPLOAD · <docType> v<n>"`.
- `GET /api/projects/:id/documents?docType` → all versions, newest first (history).
- `POST /api/documents/:id/audit` (treasurer) `{ decision: 'audited' | 'rejected', note?, reserveCentavos? }` → `Document`.
  Only the latest version, only types with `auditStatus` ≠ `not_required`. `audited` locks the document.
  Auditing a `budget_proposal` creates (or replaces, if not released) the project's reserve: `reserveCentavos` required (≥ 0); the UI pre-fills it from the confirmed budget extraction's expense total.
- Locking: a document is `locked` once audited, or once its package's 3 signatures are logged (pre: project_proposal, budget_proposal, student_agreement; post: liquidation_report). Locked documents cannot be deleted (there is no delete endpoint at all).

## Signatures
- `PUT /api/projects/:id/signatures/:package/:signatory` (editor) multipart or JSON `{ signedOn, photo? (file) | photoFileId? }` → `Signature`. Upsert. EditLog.
- `DELETE /api/projects/:id/signatures/:package/:signatory` (editor) → `204`. Not allowed once the project is `cleared` (409). EditLog.
- Any order. `:package` is `pre` or `post`.

## Templates and extractions
- `GET /api/templates/budget.xlsx`, `GET /api/templates/liquidation.xlsx` → generated workbook, one sheet `Quorum` (uploads also accept the old sheet name `OrgTrack`, else the first sheet), header row:
  `type | particular | category | quantity | unit_price` with 3 example rows and a data-validation list for `type` and `category`.
  CSV uses the same header. `unit_price` in pesos (e.g. `150.50`); parser converts to centavos; `amountCentavos = round(quantity × unitPrice)`.
- Row `type`: `funding` (money coming in: dues, raised funds, counterparts, grants), `expense`, `returned` (unspent cash returned; liquidation only).
- `POST /api/documents/:id/extractions` (editor or treasurer) `{ kind }` → `201 Extraction` parsed from that document's xlsx/csv file. PDFs/images → `415` (use the manual route). Bad rows are skipped and listed in `warnings` (`"Row 7: quantity is not a number"`); zero valid rows → `400 VALIDATION`.
- `POST /api/projects/:id/extractions` (editor or treasurer) `{ kind, documentId?, rows }` → `201 Extraction` (manual entry for PDFs).
- `GET /api/extractions/:id` → `Extraction`.
- `PATCH /api/extractions/:id` (treasurer) `{ rows }` → `Extraction`. Draft only (409).
- `POST /api/extractions/:id/discard` (treasurer) → `Extraction`. Draft only.
- `POST /api/extractions/:id/confirm` (treasurer) `{ occurredOn }` → `{ extraction: Extraction, entries: LedgerEntry[] }`. Draft only; one transaction:
  - `budget`: posts nothing. Its expense total becomes the suggested reserve for the Budget Proposal audit.
  - `liquidation`: posts up to 3 entries, each with its rows as lines and `projectId` set: addition `"Funds received · <title>"` (funding rows, category of the largest row), deduction `"Expenses · <title>"` (expense rows, `project_expense`), addition `"Returned cash · <title>"` (returned rows, `returned_cash`). Empty groups are skipped. Then releases the active reserve with reason `liquidated`.
  - Confirming a second liquidation for the same project → 409.

## Ledger
- `GET /api/ledger/summary` → `{ balanceCentavos, reservedCentavos, availableCentavos, entryCount, lastEntryAt }`. reserved = sum of active reserves; available = balance − reserved (may be negative; UI shows it red).
- `GET /api/ledger/entries?q&type&category&projectId&termId&from&to&page&pageSize` → list of `LedgerEntry`, newest first (`id desc`). `termId` filters by the project's term or by `occurredOn` inside the term dates for project-less entries.
- `GET /api/ledger/entries/:id` → `LedgerEntry & { lines: LedgerLine[], receipt: FileRef | null, createdBy: UserRef, extractionId: number | null }`.
- `POST /api/ledger/entries` (treasurer) `{ entryType, category, description, occurredOn, projectId?, receiptFileId?, amountCentavos?, lines?: { particular, quantity, unitPriceCentavos, receiptFileId? }[] }` → `201 LedgerEntry`. With lines, `amountCentavos` = sum of line amounts (a given amount must match, else 400); without lines, `amountCentavos` required > 0. `category` ≠ `reversal`.
- `POST /api/ledger/entries/:id/reverse` (treasurer) `{ reason }` → `201 LedgerEntry`: opposite type, same amount, category `reversal`, description `"Reversal of #<id> · <reason>"`, `reversesEntryId` set. Reversing a reversal or an already-reversed entry → 409.
- Posting rule (all inserts above): inside one transaction `SELECT balance_centavos FROM ledger_state WHERE id=1 FOR UPDATE`, compute `balanceAfter`, insert entry + lines, update `ledger_state`. Entries are never updated or deleted. A deduction may take the balance below zero (allowed, flagged in UI).

## Project status engine (server, after every relevant write)
- `draft` → `pre_event`: first document upload.
- `pre_event` → `approved`: latest project_proposal, budget_proposal, student_agreement all present; budget_proposal `audited`; an active reserve exists; pre signatures president, moderator, osa_coordinator all logged.
- `approved` → `post_event`: `start-post-event` or first post-stage upload.
- `post_event` → `cleared`: liquidation_report, documentation_report, evaluation present; liquidation_report `audited`; a confirmed liquidation extraction; the 3 post signatures logged.
- any except `cleared` → `cancelled`: cancel endpoint only. Statuses never move backwards on their own.
- Checklist keys (for `checklist` and the compliance board): pre `doc:project_proposal`, `doc:budget_proposal`, `doc:student_agreement`, `audit:budget_proposal`, `sig:pre:president`, `sig:pre:moderator`, `sig:pre:osa_coordinator`; post `doc:liquidation_report`, `doc:documentation_report`, `doc:evaluation`, `audit:liquidation_report`, `ledger:liquidation`, `sig:post:president`, `sig:post:moderator`, `sig:post:osa_coordinator`.

## Compliance board
- `GET /api/compliance?termId` (default current term) → `{ columns: { key, label, projects: ComplianceCard[] }[] }`, columns in order:
  `pre_docs` "Pre-event docs" (draft/pre_event missing a pre doc) · `to_audit` "To audit" (any latest doc with auditStatus pending) · `signatures` "Signatures" (pre docs done + audited, pre signatures missing; or post equivalent) · `post_docs` "Post-event" (approved/post_event missing post items) · `cleared` "Cleared".
  A project appears in exactly one column: the first that matches in the order to_audit, pre_docs, signatures, post_docs, cleared. Cancelled projects are excluded.
- `ComplianceCard = ProjectCard & { segments: { done: number; waiting: number; total: number }, nextStep: string /* "AUDIT · Budget proposal" */ }`.

## Dashboard
- `GET /api/dashboard` → `{ summary: LedgerSummary, currentTerm: Term | null, projectsByStatus: Record<ProjectStatus, number> /* current term */, toAuditCount: number, missingSignatures: number /* unsigned slots across the "signatures" column, current term */, recentEntries: LedgerEntry[] /* 5 */, myProjects: ProjectCard[] /* head or co-head, not cleared/cancelled */, upcoming: ProjectCard[] /* startsOn >= today, 5 */ }`.

## Health
- `GET /api/health` → `{ ok: true }` (no auth).
