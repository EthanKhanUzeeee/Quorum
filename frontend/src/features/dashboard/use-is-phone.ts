import { useSyncExternalStore } from 'react';

// Just under Tailwind's md, so zoomed widths such as 767.5px still count as a phone.
const PHONE = '(max-width: 767.98px)';

function subscribe(onChange: () => void): () => void {
  const media = window.matchMedia?.(PHONE);
  media?.addEventListener('change', onChange);
  return () => media?.removeEventListener('change', onChange);
}

/**
 * The phone home is a different layout, not a restyle, so only one of the two is rendered:
 * hiding one with CSS would put every figure and link in the page twice.
 */
export function useIsPhone(): boolean {
  return useSyncExternalStore(subscribe, () => window.matchMedia?.(PHONE).matches ?? false);
}
