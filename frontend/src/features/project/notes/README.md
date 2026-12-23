# project/notes

The "Notes & log" tab of a project: execution and budget gap notes, then the edit log.

## See them

Run `pnpm dev` in `frontend/`, sign in, then open a project and choose "Notes & log".

## Files

- `notes-tab.tsx` two note fields (read-only text for non-editors)
- `edit-log-list.tsx` who changed what and when, newest first
- Tests: `../overview/project-page.test.tsx`

## Rules

- Saving sends only the fields that changed.
- The edit log is read-only.
