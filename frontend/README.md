# frontend

The Quorum website: dashboard, ledger, projects, compliance board and admin pages.

> Status: every screen is built. Sign-in, navigation, permissions, ledger, projects, compliance and admin work.

## Before you start: install these
- Node.js 22 or newer: https://nodejs.org
- pnpm (see the root README for the one-time install command).
- Start the backend first (root README, Steps 2 and 3): the site has nothing to show without it.

## Run it
In `frontend/`:

```powershell
pnpm install
```

```powershell
Copy-Item .env.example .env
```

```powershell
pnpm dev
```

Open http://localhost:5174.

The other scripts (each run from `frontend/`):

```powershell
pnpm build
```
Makes the production site in `dist/`.

```powershell
pnpm preview
```
Serves the `dist/` build locally to check it before uploading.

```powershell
pnpm lint
```
```powershell
pnpm typecheck
```
```powershell
pnpm test
```
```powershell
pnpm check
```
Runs lint, typecheck, tests and build in one go.

## Files
- `index.html` page shell · `public/` favicon · `vite.config.ts` dev server port, `/api` proxy, tests
- `src/main.tsx` starts the app and loads fonts · `src/app.tsx` routes · `src/index.css` colors, fonts, shadow
- `src/components/` shared pieces (buttons, cards, drawers, fields, money, status dots)
- `src/features/` the real screens: `admin/`, `audit/`, `compliance/`, `dashboard/`, `ledger/`, `project/`, `projects/`
- `src/layout/` top bar, one-page scroll and hidden menu wheel (wide screens), top bar and bottom nav (phones), sign-in and admin guards
- `src/lib/` `api.ts` talks to the backend · `types.ts` data shapes · `auth.tsx` who is signed in · `permissions.ts` who sees which buttons · `google-identity.ts` loads Google sign-in · `money.ts` peso formatting
- `src/pages/` one file per screen, each built from a folder in `src/features/`
- `src/test/` test setup

## How it works
- Pages call the backend at `/api`, and Vite forwards that to port 3001 on your laptop while you develop.
- Signing in sets a cookie, so the site can ask the backend "who am I?" on every load. Signed out means you land on `/sign-in`.
- Roles decide what you can do: members read, officers and Project Heads edit their projects, the Treasurer audits, admins manage people. Read-only users never see edit buttons at all.
- The backend checks every permission itself, so hiding a button is only for tidiness.
- The site has a light and a dark theme: dark is the default until you press "Dark mode" or "Light mode" (top bar, or "More" on a phone), and this browser remembers the pick.
- On wide screens, Dashboard, Ledger, Projects and Compliance are one long page: scroll, or use the menu wheel. The logo goes back to Dashboard. The address follows the part you are looking at.
- Projects are a stack of folders: scroll, drag or use the arrow keys over it (up goes forward, down goes back), then click the front folder: it opens and goes to the project.
- The menu wheel hides at the right edge. The white handle (black in light mode) marks the page you are on. Hover the wheel (or tap it) to open it, then scroll over it to move to the next or previous page, or click one.
- Locally, `VITE_DEV_LOGIN=true` adds test sign-in choices (Member, Project head, Treasurer, Officer, Admin) in `pnpm dev` only, for the sample people listed in `sql/README.md`.

- Prototype setting: with `OPEN_ROLE_SWITCH=true` in the backend settings, everyone gets a "Choose how to enter" page (Member, Project head, Treasurer, Officer, Admin) after signing in, and can switch later from the top bar.

## Settings (.env)
Copy `.env.example` to `.env`, then restart `pnpm dev` after any change.

- `VITE_GOOGLE_CLIENT_ID` — # OAuth client ID from Google Cloud Console (same one as the backend's GOOGLE_CLIENT_ID)
- `VITE_DEV_LOGIN` — # true shows the test sign-in choices, only in `pnpm dev` (only works if the backend has DEV_LOGIN=true) · # Laptop only: leave it unset on the live site.

## Put it online
Render static site: build command `pnpm build`, publish directory `dist`, plus a `VITE_GOOGLE_CLIENT_ID` setting (deploy-render skill).

## Common problems
- "Could not reach the server": the backend is not running. Start it in `backend/` with `pnpm dev` and leave that window open.
- Asked to sign in again: the sign-in cookie lasts 7 days, and changing `SESSION_SECRET` in the backend settings also signs everyone out.
- No Google button on the sign-in page: `VITE_GOOGLE_CLIENT_ID` is empty in `.env`. Set it and restart `pnpm dev`.
- Test sign-in buttons say "Sign-in failed": set `DEV_LOGIN=true` in the backend and run `pnpm db:setup` once.
