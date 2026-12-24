# dashboard

The home screen: a grid of tiles from 768px up, and a tabbed "Home" on phones. Data shapes: "Dashboard" in `.work/api-contract.md`.

## See them

Run `pnpm dev` in `backend/` and in `frontend/`, then open http://localhost:5174/.

## Files

- Wide screens: `dashboard-grid.tsx`, with `balance-tile.tsx`, `term-tile.tsx`, `recent-entries.tsx`, `tile.tsx` (card with heading)
- Phones: `home-tabs.tsx` (Updates, Ledger, Projects)
- Shared: `project-items.tsx` (project cards and rows), `no-current-term.tsx`
- Logic: `api.ts` (the one query), `needs-action.ts` (blue edge), `use-is-phone.ts` (which layout)
- `dashboard-page.test.tsx` tests; the page itself is `pages/dashboard-page.tsx`

## Rules

- "To audit" and "Missing signatures" show to officer-level users only.
- A project needs my action when I head it and its current stage lacks documents or signatures, or it is approved and the event is over.
- The term bar counts cleared as done and pre-event, approved and post-event as waiting; cancelled projects are left out.
- The query refetches every time the page opens and after writes that change its figures. On wide screens it stays open beside the other pages, so another person's changes show when the window regains focus or on reload.
