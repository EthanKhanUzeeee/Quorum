# backend

The OrgTrack API: sign-in, roster, projects, documents, audits, signatures and the budget ledger.

> Planned: built by tickets T001-T010. Sections fill in as tickets land.

## Before you start: install these
- Node.js 22+ and pnpm (see the root README). No database install: PGlite runs inside the backend.

## Run it

```powershell
pnpm install
```

```powershell
Copy-Item .env.example .env
```

```powershell
pnpm db:setup
```

```powershell
pnpm dev
```

## Test it

```powershell
pnpm check
```

## Files
- `src/routes/` URL paths · `src/controllers/` request handlers · `src/middlewares/` auth, roles, errors, uploads
- `test/` Vitest + supertest tests

## Settings (.env)
See `.env.example`: every variable has a comment.

## API
Full contract: `../.work/api-contract.md`.

## Put it online
Render web service + Render Postgres + Cloudflare R2 (deploy-render skill).

## Common problems
- `401` everywhere locally: sign in again; cookies are per port.
