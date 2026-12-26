import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { AppRoutes } from '../app';
import { api, createQueryClient } from '../lib/api';
import { AuthProvider } from '../lib/auth';
import type { Role, User } from '../lib/types';

beforeEach(() => {
  vi.stubEnv('VITE_GOOGLE_CLIENT_ID', '');
  vi.stubEnv('VITE_DEV_LOGIN', 'false');
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

function userWith(roles: Role[]): User {
  return {
    id: 1,
    email: 'sample@my.xu.edu.ph',
    name: 'Sam Sample',
    roles,
    joinedTermId: null,
    active: true,
    lastLoginAt: null,
    canSwitchRole: false,
  };
}

const unauthenticated = () =>
  Response.json({ error: { code: 'UNAUTHENTICATED', message: 'Sign in' } }, { status: 401 });

/** Answers /me with this user (null = signed out). Every page's own data stays loading. */
function mockSession(user: User | null) {
  const fetchMock = vi.fn<typeof fetch>(async (url, init) => {
    if (url === '/api/auth/logout' && init?.method === 'POST') {
      return new Response(null, { status: 204 });
    }
    if (url === '/api/auth/me') return user ? Response.json({ user }) : unauthenticated();
    // No screen asks for this one without a query, so only the 401 test below reaches it.
    if (url === '/api/projects') return unauthenticated();
    // Loading for ever, so no section's 401 signs the user out mid-test.
    return new Promise<Response>(() => {});
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function CurrentPath() {
  return <output data-testid="path">{useLocation().pathname}</output>;
}

function renderAt(path: string) {
  render(
    <QueryClientProvider client={createQueryClient()}>
      <MemoryRouter initialEntries={[path]}>
        <AuthProvider>
          <AppRoutes />
          <CurrentPath />
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const topBar = async () => {
  const logo = await screen.findByRole('link', { name: 'Quorum, go to Dashboard' });
  return within(logo.closest('header')!);
};

const menu = () => within(screen.getByRole('navigation', { name: 'Menu wheel' }));

test('a signed-out visitor is redirected to /sign-in', async () => {
  mockSession(null);
  renderAt('/ledger');
  expect(await screen.findByText('Sign in with your XU Google account')).toBeInTheDocument();
  expect(screen.getByTestId('path')).toHaveTextContent('/sign-in');
});

test('a member gets the no-access page on admin routes', async () => {
  mockSession(userWith(['member']));
  renderAt('/admin/roster');
  expect(await screen.findByRole('heading', { name: 'No access' })).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Admin' })).not.toBeInTheDocument();
});

test('an admin can open admin routes and sees the Admin link', async () => {
  mockSession(userWith(['admin', 'officer']));
  renderAt('/admin');
  expect(await screen.findByRole('heading', { name: 'Admin' })).toBeInTheDocument();
  expect(menu().getByRole('link', { name: 'Admin' })).toHaveAttribute('aria-current', 'page');
});

test('the top bar names who is signed in and has no page tabs', async () => {
  mockSession(userWith(['treasurer', 'officer']));
  renderAt('/');
  const bar = await topBar();
  expect(bar.getAllByRole('link')).toHaveLength(1);
  expect(bar.getByText('Sam Sample')).toBeInTheDocument();
  expect(bar.getByText('treasurer · officer')).toBeInTheDocument();
  expect(screen.queryByRole('navigation', { name: 'Main' })).not.toBeInTheDocument();
  for (const name of ['Dashboard', 'Ledger', 'Projects', 'Compliance']) {
    expect(menu().getByRole('link', { name })).toBeInTheDocument();
  }
  expect(menu().queryByRole('link', { name: 'Admin' })).not.toBeInTheDocument();
});

test('the More sheet holds Compliance and Sign out, and signing out leaves the app', async () => {
  const fetchMock = mockSession(userWith(['member']));
  const user = userEvent.setup();
  renderAt('/');
  await user.click(await screen.findByRole('button', { name: 'More' }));
  const sheet = within(screen.getByRole('dialog', { name: 'More' }));
  expect(sheet.getByRole('link', { name: 'Compliance' })).toBeInTheDocument();
  expect(sheet.queryByRole('link', { name: 'Admin' })).not.toBeInTheDocument();
  await user.click(sheet.getByRole('button', { name: 'Sign out' }));
  expect(await screen.findByText('Sign in with your XU Google account')).toBeInTheDocument();
  expect(fetchMock).toHaveBeenCalledWith(
    '/api/auth/logout',
    expect.objectContaining({ method: 'POST' }),
  );
});

test('the top bar and More sheet toggles flip the theme and store it', async () => {
  mockSession(userWith(['member']));
  const user = userEvent.setup();
  renderAt('/');
  await user.click((await topBar()).getByRole('button', { name: 'Dark mode' }));
  expect(document.documentElement.dataset.theme).toBe('dark');
  expect(localStorage.getItem('quorum-theme')).toBe('dark');

  await user.click(screen.getByRole('button', { name: 'More' }));
  const sheet = within(screen.getByRole('dialog', { name: 'More' }));
  await user.click(sheet.getByRole('button', { name: 'Light mode' }));
  expect(document.documentElement.dataset.theme).toBe('light');
  expect(localStorage.getItem('quorum-theme')).toBe('light');
});

test('a 401 from any request signs the user out', async () => {
  mockSession(userWith(['member']));
  renderAt('/projects');
  await topBar();
  await expect(api.get('/projects')).rejects.toMatchObject({ status: 401 });
  expect(await screen.findByText('Sign in with your XU Google account')).toBeInTheDocument();
});

test('an unknown address shows the not-found page', async () => {
  mockSession(userWith(['member']));
  renderAt('/nowhere');
  expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument();
});
