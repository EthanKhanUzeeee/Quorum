# frontend

The OrgTrack website: dashboard, ledger, projects, compliance tracker and admin pages.

> Sign-in, navigation and permissions work (T013). Most screens still say "not built yet".

## Before you start: install these
- Node.js 22+ and pnpm (see the root README). Start the backend first.

## Run it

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

Run all checks (lint, typecheck, tests, build):

```powershell
pnpm check
```

## Sign in on your laptop
- Keep `VITE_DEV_LOGIN=true` here and set `DEV_LOGIN=true` in the backend.
- Load the sample data once (`pnpm db:setup` in `backend/`).
- Click a "Sign in as ..." button. The four fake people are listed in `sql/README.md`.

## Files
- `index.html` page shell · `public/` favicon · `vite.config.ts` dev server, `/api` proxy, tests
- `src/main.tsx` starts the app and loads fonts · `src/app.tsx` routes · `src/index.css` colors, fonts, shadow
- `src/lib/` `api.ts` talks to the backend · `types.ts` data shapes (copy of the API contract) · `auth.tsx` who is signed in · `permissions.ts` who sees which buttons · `google-identity.ts` loads Google sign-in · `money.ts` peso formatting
- `src/layout/` navy sidebar (wide screens), top bar and bottom nav (phones), pages that need sign-in or admin
- `src/pages/` one file per screen · `src/components/` shared pieces
- `src/test/setup.ts` test setup

## How it works
- The site calls the backend at `/api` (Vite forwards it to port 3001 on your laptop).
- On load it asks the backend who you are. Signed out means you go to `/sign-in`.
- Hidden buttons are only for tidiness; the backend checks every permission itself.

## Settings (.env)
See `.env.example`. Restart `pnpm dev` after changing `.env`.

## Put it online
Render static site (deploy-render skill).

## Common problems
- "Could not reach the server": the backend is not running.
- "Google sign-in is not set up": `VITE_GOOGLE_CLIENT_ID` is empty in `.env`.
- Sample-user buttons say "Sign-in failed": set `DEV_LOGIN=true` in the backend and run `pnpm db:setup`.
