# project/signatures

The President, Moderator and OSA-SACDEV Coordinator sign-offs of each package, logged after the paper is signed.

## See them

Run `pnpm dev` in `frontend/`, sign in, open a project from http://localhost:5174/projects, then pick the Documents tab.

## Files

- Panel: `signatures-panel.tsx` (one per package)
- Dialog: `log-signature-dialog.tsx` (date and optional signed page)
- Data: `api.ts`
- Tests: `../documents/documents-tab.test.tsx`

## Rules

- Log and Undo come from `canEdit`; cancelled and cleared projects offer neither.
- Signing order is free.
