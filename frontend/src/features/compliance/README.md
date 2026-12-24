# compliance

The compliance tracker: every project of a term in five columns, from missing documents to cleared, each card with its progress and next step. Data shapes: "Compliance board" in `.work/api-contract.md`.

## See them

Run `pnpm dev` in `backend/` and in `frontend/`, then open http://localhost:5174/compliance.

## Files

- Board: `compliance-board.tsx` (columns, states, audit dialog), `compliance-card.tsx`
- Data: `api.ts`
- `compliance-page.test.tsx` tests; the page itself is `pages/compliance-page.tsx`

## Rules

- Only the Treasurer sees "Audit", and only on cards in "To audit".
- The document to audit is read from the card's `nextStep`, so it must match the server's wording.
- Columns sit side by side from 1024px and scroll sideways below that.
- No `termId` in the URL means the current term. On the one-page layout the URL holds it while Compliance is in view; `lib/section.ts` keeps it otherwise.
