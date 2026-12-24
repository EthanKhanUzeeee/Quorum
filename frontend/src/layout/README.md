# frontend/src/layout

The frame around every signed-in screen, plus the sign-in and admin guards.

## Files
- `app-shell.tsx` puts the pieces around the current page
- `sidebar.tsx` right-side panel (768px and wider): logo, menu wheel, your name, theme switch, Sign out
- `nav-wheel.tsx` the endless half wheel of page links inside that panel
- `top-bar.tsx`, `bottom-nav.tsx` phone navigation
- `nav-items.ts` the list of pages both menus use
- `theme-toggle.tsx`, `sign-out-button.tsx`, `splash.tsx` small shared pieces
- `guards.tsx` sends signed-out visitors to `/sign-in` and non-admins to "No access"

## How it works
- Scroll the mouse wheel over the right panel to turn the menu. This does not open a page.
- Click a menu pill to open its page. The wheel turns to the current page.
- Tab moves through every page and turns the wheel to the focused one.
- The wheel and its float-out effect are instant when your device asks for reduced motion.
