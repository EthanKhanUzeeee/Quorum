# project/documents

The Documents tab of a project: the six pre- and post-event document slots, their version history and the upload actions.

## See them

Run `pnpm dev` in `frontend/`, sign in, open a project from http://localhost:5174/projects, then pick the Documents tab.

## Files

- Tab: `documents-tab.tsx` (both groups, with their signature panels)
- Slot: `document-slot.tsx`, `document-history.tsx`, `file-details.tsx` (file name, link, lock mark)
- Data: `api.ts` (upload, history, refresh after a write), `types.ts`
- Tests: `documents-tab.test.tsx` (the tab, audit dialog and signature log)

## Rules

- Upload actions come from `canEdit` and are left out (not disabled) for everyone else.
- Editors see post-event slots disabled, with the reason, until the project is approved.
- Cancelled and cleared projects take no uploads.
- A locked version is never replaced: a correction is a new version.
- A hidden file (Student Agreement Form) shows "Officers and heads only" instead of a link.
