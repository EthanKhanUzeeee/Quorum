# admin

The admin screens: the roster (everyone who has joined, their roles, and whether they are active) and academic terms. Only users with the `admin` role get in. Data shapes: "Roster and terms" in `.work/api-contract.md`.

## See them

Run `pnpm dev` in `backend/` and in `frontend/`, sign in as an admin, then open http://localhost:5174/admin/roster or `/admin/terms`.

## Files

- Roster: `roster-tab.tsx`, `add-person-dialog.tsx`, `edit-person-dialog.tsx`, `roles-field.tsx`
- Terms: `terms-tab.tsx`, `add-term-dialog.tsx`, `set-current-dialog.tsx`
- Shared here: `checkbox.tsx`, `state-dot.tsx`
- Data: `api.ts` (queries and mutations), `form.ts` (role names and the email check)
- `admin-page.test.tsx` tests; the page itself is `pages/admin-page.tsx`

## Rules

- Any verified XU Google account can sign in and joins the roster as a member. Adding a person by hand is for giving a role before their first sign-in.
- People are never deleted; leavers are made inactive. Inactive is the only way to block someone from signing in.
- The last active admin cannot be deactivated or lose the admin role (the server answers 409).
- The route guard only hides the screen; the server is what enforces.
