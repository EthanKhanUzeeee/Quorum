# project/overview

The top of a project page (header and actions) and its Overview tab: checklist, reserve, ledger entries, description.

## See them

Run `pnpm dev` in `frontend/`, sign in, then open a project from http://localhost:5174/projects.

## Files

- Header: `project-header.tsx`
- Dialogs: `edit-details-dialog.tsx`, `assign-heads-dialog.tsx`, `cancel-project-dialog.tsx`, `save-error.tsx`
- Overview tab: `overview-tab.tsx`, `checklist-card.tsx`, `ledger-links.tsx`
- Tests: `project-page.test.tsx` (the whole project page)
- Shared by all tabs, one folder up: `use-project.ts` (requests), `project-tabs.tsx` (sub-routes)

## Rules

- The checklist is the only hero on the screen.
- Actions come from `canEdit` and the officer role, and are left out (not disabled) for everyone else.
- A cancelled project offers no changes.
