# ledger

The ledger screen: balance, filtered entry list and the entry drawer. Read-only for everyone. Data shapes: "Ledger" in `.work/api-contract.md`.

## See them

Run `pnpm dev` in `backend/` and in `frontend/`, then open http://localhost:5174/ledger. `/ledger/<id>` opens one entry.

## Files

- Screen parts: `ledger-summary.tsx`, `ledger-filters.tsx`, `ledger-list.tsx`, `entry-drawer.tsx`
- Data: `api.ts` (queries and response types), `filters.ts` (filters kept in the URL), `format.ts` (category names and dates)
- `ledger-page.test.tsx` tests; the page itself is `pages/ledger-page.tsx`

## Rules

- Green and red are for ledger entries and a negative available balance only.
- Filters live in the URL query string (`q`, `type`, `category`, `termId`).
- Entries cannot be edited or deleted.
