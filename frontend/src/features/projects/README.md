# projects

The projects archive: every project across terms as folder cards, with status tabs, search, a term filter and a "Mine" toggle. Officers can start a new project. Data shapes: "Projects" in `.work/api-contract.md`.

## See them

Run `pnpm dev` in `backend/` and in `frontend/`, then open http://localhost:5174/projects.

## Files

- Screen parts: `project-filters.tsx`, `project-list.tsx` (grid, states, pages), `project-card.tsx`
- New project: `new-project-dialog.tsx`, `user-picker.tsx` (searchable head and co-head picker)
- Data: `api.ts` (queries and the create call), `filters.ts` (filters kept in the URL)
- `projects-page.test.tsx` tests; the page itself is `pages/projects-page.tsx`

## Rules

- Only officer-level users see "New project"; members do not get a disabled button.
- Filters live in the URL query string (`status`, `q`, `termId`, `mine`, `page`). No `termId` means the current term; `termId=all` means every term. On the one-page layout the URL holds them while Projects is in view; `lib/section.ts` keeps them otherwise.
