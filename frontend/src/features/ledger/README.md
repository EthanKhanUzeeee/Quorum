# ledger

The ledger screen: balance, filtered entry list and the entry drawer. Everyone can read; only the Treasurer sees "Add entry" and "Reverse entry". Data shapes: "Ledger" in `.work/api-contract.md`.

## See them

Run `pnpm dev` in `backend/` and in `frontend/`, then open http://localhost:5174/ledger. `/ledger/<id>` opens one entry.

## Files

- Screen parts: `ledger-summary.tsx`, `ledger-filters.tsx`, `ledger-list.tsx`, `entry-drawer.tsx`
- Treasurer actions: `add-entry-dialog.tsx` (with `lines-editor.tsx`, `project-picker.tsx`), `reverse-entry.tsx`
- Entry input: `entry-form.ts` (checks, and pesos to integer centavos)
- Data: `api.ts` (queries, mutations and response types), `filters.ts` (filters kept in the URL), `format.ts` (category names and dates)
- `ledger-page.test.tsx` and `ledger-actions.test.tsx` tests; the page itself is `pages/ledger-page.tsx`

## Rules

- Green and red are for ledger entries and a negative available balance only.
- Filters live in the URL query string (`q`, `type`, `category`, `termId`). On the one-page layout the URL holds them while Ledger is in view; `lib/section.ts` keeps them otherwise.
- Entries cannot be edited or deleted; a mistake is fixed with a reversal.
