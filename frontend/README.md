# frontend

The OrgTrack website: dashboard, ledger, projects, compliance tracker and admin pages.

> Scaffold ready (T011). Screens are built by the later tickets.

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

## Files
- `index.html` page shell · `public/` favicon · `vite.config.ts` dev server, `/api` proxy, tests
- `src/main.tsx` starts the app and loads fonts · `src/app.tsx` root component · `src/index.css` colors, fonts, shadow
- `src/lib/money.ts` peso formatting from centavos · `src/test/setup.ts` test setup
- Planned: `src/pages/` one file per screen · `src/components/` shared pieces

## How it works
The site calls the backend at `/api` (Vite forwards it to port 3001 on your laptop).

## Settings (.env)
See `.env.example`.

## Put it online
Render static site (deploy-render skill).

## Common problems
- Blank page with "Failed to fetch": the backend is not running.
