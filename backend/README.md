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

Sign-in requires a verified `my.xu.edu.ph` or `xu.edu.ph` address on the active
roster. Use `ADMIN_EMAILS` to list the XU emails that should be added as admins
and officers on their first sign-in if they are new to the roster.

## Sign in locally without Google

Set `DEV_LOGIN=true` in the local backend environment and restart the API. Send
`POST /api/auth/dev-login` with `Content-Type: application/json`, `X-OrgTrack: 1`,
and a JSON body containing `email`. Use an active roster email from the development
seed or an XU address configured in `ADMIN_EMAILS`. The API sets the session cookie
on a successful response. The route is available only outside production.

## API

- `GET /api/users?q&role&active&page&pageSize` lists roster users for officers, treasurers, and admins.
- `GET /api/users/options` lists active roster users for any signed-in user.
- `POST /api/users` adds a roster user as an admin.
- `PATCH /api/users/:id` updates a roster user as an admin.
- `GET /api/terms` lists academic terms newest first for any signed-in user.
- `GET /api/terms/current` returns the current term or `null` for any signed-in user.
- `POST /api/terms` creates an academic term as an admin.
- `PATCH /api/terms/:id` updates an academic term as an admin.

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
- `src/routes/` mounts the API routes and `src/controllers/` handles requests.
- `src/middlewares/` contains authentication, role guards, CSRF protection, and error handling.
- `src/lib/` contains Google verification, sessions, permissions, and application errors.
- `src/services/` contains roster, sign-in, and academic term logic.
- `src/scripts/db-setup.ts` applies the SQL files from `../sql/`.
- `test/` contains Vitest and Supertest tests and their fixtures.
