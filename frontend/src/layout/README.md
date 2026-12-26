# frontend/src/layout

The frame around every signed-in screen, plus the sign-in and admin guards.

## Files

- `app-shell.tsx` puts the pieces around the current page
- `top-bar.tsx` the bar at the top: logo (goes to Dashboard), your name, theme switch and Sign out from 768px up; the title bar on phones
- `home-sections.tsx` from 768px up, stacks Dashboard, Ledger, Projects and Compliance into one page
- `use-section-scroll.ts` keeps the address and the scroll position of that page in step
- `sidebar.tsx` the menu wheel hidden at the right edge (768px and wider): opening and closing
- `nav-wheel.tsx` the endless half wheel of page links, its two turning rings and the handle that points at the current page
- `bottom-nav.tsx` phone navigation
- `nav-items.ts` the list of pages both menus use
- `role-switcher.tsx` the Switch role menu, shown only when the server lists your email in `ROLE_SWITCH_EMAILS` or has `OPEN_ROLE_SWITCH=true`: it sets your own role, then reloads your user and all page data (in the top bar from 768px up, and in the phone More sheet)
- `theme-toggle.tsx`, `sign-out-button.tsx`, `splash.tsx` small shared pieces
- `guards.tsx` sends signed-out visitors to `/sign-in` and non-admins to "No access"

## How it works

- Scrolling the page moves the address, the marked item and the wheel to the part in view, without adding history.
- Opening or clicking `/`, `/ledger`, `/projects` or `/compliance` scrolls to that part. Each keeps its own filters.
- The wheel shows only the edge of its rings until you hover it, Tab into it or tap it. Escape closes it.
- Scrolling over the open wheel steps to the next or previous page. Admin is opened by clicking only.
- `/projects/<id>` and `/admin` are separate pages with the same top bar and wheel.
- From 768px up the wheel is the only page menu.
- Picking the logo or a wheel item moves focus to that part; stepping with the mouse wheel does not.
- While a dialog is open, resizing past 768px waits, so typed input is not lost.
- The rings turn slowly. That, other animation and smooth scrolling are off when your device asks for reduced motion.
