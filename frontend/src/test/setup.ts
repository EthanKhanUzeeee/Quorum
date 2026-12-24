import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// Node's own localStorage global hides jsdom's and is undefined without a flag, so use a stand-in.
const stored = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  writable: true,
  value: {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => void stored.set(key, String(value)),
    removeItem: (key: string) => void stored.delete(key),
    clear: () => stored.clear(),
  },
});

// jsdom has no matchMedia. Tests ask for reduced motion, so the menu wheel turns at once.
Object.defineProperty(window, 'matchMedia', {
  configurable: true,
  writable: true,
  value: (query: string) => ({
    matches: query.includes('prefers-reduced-motion'),
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }),
});

// jsdom cannot scroll. The one-page layout scrolls to the section in the address.
window.scrollTo = () => {};
Element.prototype.scrollIntoView = () => {};

// Vitest globals are off, so Testing Library cannot register its own cleanup.
afterEach(() => {
  cleanup();
  // A theme picked in one test must not carry into the next.
  stored.clear();
  delete document.documentElement.dataset.theme;
});
