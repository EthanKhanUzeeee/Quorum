# projects

The projects archive: every project across terms as a stack of folders, with status tabs, search, a term filter and a "Mine" toggle. Officers can start a new project. Data shapes: "Projects" in `.work/api-contract.md`.

## See them

Run `pnpm dev` in `backend/` and in `frontend/`, then open http://localhost:5174/projects.

## Files

- Screen parts: `project-filters.tsx`, `project-list.tsx` (states, pages), `folder-stack.tsx` (the stack, the pick sequence, input), `project-card.tsx` (a folder's face), `folder-papers.tsx` (documents), `folder-geometry.ts` (shape and poses), `use-stack-position.ts` (the glide)
- New project: `new-project-dialog.tsx`, `user-picker.tsx` (searchable head and co-head picker)
- Data: `api.ts` (queries and the create call), `filters.ts` (filters kept in the URL)
- `projects-page.test.tsx` tests; the page itself is `pages/projects-page.tsx`

## Rules

- Wheel up, drag up or Arrow Up goes forward through the stack; down goes back (the owner asked for this inverted direction). At either end the page scrolls as usual.
- Click, tap or Enter on the front folder (a folder behind rolls forward first) pulls it out, swings its cover open, raises its papers and then opens the project page by itself after about 1.2s. Escape or a click during that puts it back. Back returns to the same folder. Reduced motion skips it all and opens at once.
- Only officer-level users see "New project"; members do not get a disabled button.
- Filters live in the URL query string (`status`, `q`, `termId`, `mine`, `page`). No `termId` means the current term; `termId=all` means every term. On the one-page layout the URL holds them while Projects is in view; `lib/section.ts` keeps them otherwise.
