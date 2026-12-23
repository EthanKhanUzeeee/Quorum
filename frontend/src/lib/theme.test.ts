import { afterEach, expect, test, vi } from 'vitest';
import { setTheme, watchTheme } from './theme';

let stop: (() => void) | undefined;

afterEach(() => {
  stop?.();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  localStorage.clear();
});

/** A device whose dark setting the test can change. */
function mockDevice(dark: boolean) {
  const device = { dark };
  vi.stubGlobal('matchMedia', () => ({
    get matches() {
      return device.dark;
    },
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

const theme = () => document.documentElement.dataset.theme;

test('is dark by default, whatever the device says', () => {
  mockDevice(false);
  stop = watchTheme();
  expect(theme()).toBe('dark');
});

test('a saved choice wins', () => {
  localStorage.setItem('orgtrack-theme', 'light');
  mockDevice(true);
  stop = watchTheme();
  expect(theme()).toBe('light');
});

test('picking a theme applies and stores it', () => {
  mockDevice(false);
  setTheme('light');
  expect(theme()).toBe('light');
  expect(localStorage.getItem('orgtrack-theme')).toBe('light');
});

test('storage that throws keeps the pick until reload without breaking', () => {
  const blocked = () => {
    throw new Error('blocked');
  };
  vi.stubGlobal('localStorage', { getItem: blocked, setItem: blocked });
  stop = watchTheme();
  expect(theme()).toBe('dark');
  setTheme('light');
  expect(theme()).toBe('light');
});
