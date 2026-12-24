import { useEffect, useRef } from 'react';

const focusable = 'a[href], button, input, select, textarea, [tabindex]';

// Only the top panel reacts to keys, so a dialog opened from a drawer closes on its own.
const openPanels: HTMLElement[] = [];

/** Focus trap, Esc to close, scroll lock and focus return for Drawer and Dialog. */
export function useModal(open: boolean, onClose: () => void) {
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);

  useEffect(() => {
    closeRef.current = onClose;
  });

  useEffect(() => {
    const panel = panelRef.current;
    if (!open || !panel) return;
    const opener = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    openPanels.push(panel);
    if (!panel.contains(document.activeElement)) panel.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (openPanels.at(-1) !== panel) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        closeRef.current();
        return;
      }
      if (event.key !== 'Tab') return;
      const items = [...panel.querySelectorAll<HTMLElement>(focusable)].filter(
        (el) => el.tabIndex >= 0 && !el.matches(':disabled') && !el.closest('[hidden]'),
      );
      const first = items[0];
      const last = items.at(-1);
      const active = document.activeElement;
      const outside = active === panel || !panel.contains(active);
      if (!first || !last) {
        event.preventDefault();
      } else if (event.shiftKey && (outside || active === first)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || !panel.contains(active))) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      openPanels.splice(openPanels.indexOf(panel), 1);
      document.body.style.overflow = overflow;
      // Returning focus must not move the page from where the reader is.
      opener?.focus({ preventScroll: true });
    };
  }, [open]);

  return panelRef;
}
