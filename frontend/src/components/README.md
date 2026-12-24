# components

Shared pieces every screen is built from. Colors, type and spacing rules: `.work/context/ui-spec.md`.

## See them

Run `pnpm dev` in `frontend/`, then open http://localhost:5174/_ui (development only).

## Files

- Actions: `button.tsx`, `icon-button.tsx`, `chip.tsx`, `pill-tabs.tsx`
- Forms: `text-field.tsx`, `text-area.tsx`, `select.tsx`, `search-input.tsx`, `file-drop.tsx`, `field.tsx` (label and error wiring), `label.tsx`
- Display: `card.tsx`, `stat-tile.tsx`, `money-hero.tsx`, `amount.tsx`, `status-dot.tsx`, `segmented-bar.tsx`, `date-block.tsx`
- Headings: `page-title.tsx` (page titles and card headings; one level lower when stacked on the one-page layout)
- Overlays: `drawer.tsx`, `dialog.tsx`, `use-modal.ts` (Esc, focus trap, focus return)
- States: `empty-state.tsx`, `skeleton.tsx`, `inline-error.tsx`
- `styles.ts` shared class names; `*.test.tsx` tests

## Rules

- Green and red appear only in `Amount`.
- For read-only users, leave actions out instead of disabling them.
