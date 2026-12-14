# OrgTrack backend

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

## Test it

```powershell
pnpm check
```

This runs `pnpm lint`, `pnpm typecheck`, `pnpm test`, and `pnpm build` in order.
The tests use fresh in-memory PGlite databases.

## Files

- `src/app.ts` creates the Express app with an injected database.
- `src/server.ts` starts the API using `src/config.ts`.
- `src/db/` contains the database adapters and schema setup.
- `src/routes/` mounts the API routes.
- `src/middlewares/` contains CSRF protection and error handling.
- `src/lib/` contains the application error class.
- `src/scripts/db-setup.ts` applies the SQL files from `../sql/`.
- `test/` contains Vitest and Supertest tests and their fixtures.

Later tickets will add `src/controllers/` and `src/services/`.
