# frontend

The OrgTrack website: dashboard, ledger, projects, compliance tracker and admin pages.

> Planned: built by tickets T011-T024. Sections fill in as tickets land.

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

## Files
- `src/pages/` one file per screen · `src/components/` shared pieces · `src/lib/` API client, money format, auth

## How it works
The site calls the backend at `/api` (Vite forwards it to port 3001 on your laptop).

## Settings (.env)
See `.env.example`.

## Put it online
Render static site (deploy-render skill).

## Common problems
- Blank page with "Failed to fetch": the backend is not running.
