# project

One project's page: its header and one folder per tab.

## See them
Run `pnpm dev` in `frontend/`, sign in, then open a project from http://localhost:5174/projects.

## Files
- Shared by all tabs: `project-tabs.tsx` (sub-routes), `use-project.ts` (requests)
- Header and Overview tab: `overview/`
- Documents tab: `documents/`, `signatures/`
- Notes & log tab: `notes/`
- The Figures tab is not built yet.

## Rules
- Actions come from `canEdit`, `canAudit` and the user's role; they are left out for everyone else.
- A cancelled project offers no changes.
