import { afterEach, expect, test, vi } from 'vitest';
import { setTheme, watchTheme } from './theme';

let stop: (() => void) | undefined;

afterEach(() => {
  stop?.();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** A device whose dark setting the test can change. */
function mockDevice(dark: boolean) {
  const changes = new EventTarget();
  const device = { dark };
  vi.stubGlobal('matchMedia', () => ({
    get matches() {
      return device.dark;
    },
    addEventListener: changes.addEventListener.bind(changes),
    removeEventListener: changes.removeEventListener.bind(changes),
  }));
  return (next: boolean) => {
    device.dark = next;
    changes.dispatchEvent(new Event('change'));
  };
}

const theme = () => document.documentElement.dataset.theme;

test('follows the device by default, including live changes', () => {
  const setDeviceDark = mockDevice(true);
  stop = watchTheme();
  expect(theme()).toBe('dark');
  setDeviceDark(false);
  expect(theme()).toBe('light');
});

test('a saved choice wins over the device', () => {
  localStorage.setItem('orgtrack-theme', 'light');
  const setDeviceDark = mockDevice(true);
  stop = watchTheme();
  expect(theme()).toBe('light');
  setDeviceDark(true);
  expect(theme()).toBe('light');
});

test('picking a theme applies and stores it', () => {
  mockDevice(false);
  setTheme('dark');
  expect(theme()).toBe('dark');
  expect(localStorage.getItem('orgtrack-theme')).toBe('dark');
});

test('storage that throws keeps the pick until reload without breaking', () => {
  const blocked = () => {
    throw new Error('blocked');
  };
  vi.stubGlobal('localStorage', { getItem: blocked, setItem: blocked });
  const setDeviceDark = mockDevice(false);
  stop = watchTheme();
  expect(theme()).toBe('light');
  setTheme('dark');
  setDeviceDark(false);
  expect(theme()).toBe('dark');
});
