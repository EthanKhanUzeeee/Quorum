# project/figures

The Figures tab of a project: template downloads, turning a budget or liquidation into a draft, and the Treasurer's review and confirmation into the ledger.

## See them

Run `pnpm dev` in `frontend/`, sign in, open a project from http://localhost:5174/projects, then pick the Figures tab.

## Files

- Tab: `figures-tab.tsx` (template links, "Read figures", the list of drafts and confirmed figures)
- New draft: `read-figures.tsx` (read an uploaded spreadsheet or type the rows)
- One set of figures: `extraction-view.tsx` (warnings, totals, discard, confirm, posted links)
- Rows: `rows-table.tsx` (grouped view), `rows-form.tsx` (editor), `rows.ts` (grouping and validation)
- Data: `api.ts` (read, enter, save, discard, confirm)
- Tests: `figures-tab.test.tsx`

## Rules

- Money is integer centavos; quantities are strings with up to 2 decimals.
- "Read figures" shows for editors and the Treasurer. Editing, discarding and confirming are the Treasurer's only.
- Only `.xlsx` and `.csv` files are read; a PDF is typed in.
- Confirming a budget posts nothing. Confirming a liquidation lists the ledger entries first.
- Discarded figures keep their heading but not their rows.
