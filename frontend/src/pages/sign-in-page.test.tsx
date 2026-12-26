import { QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { createQueryClient } from '../lib/api';
import { AuthProvider } from '../lib/auth';
import type { GoogleIdentity } from '../lib/google-identity';
import { SignInPage } from './sign-in-page';

beforeEach(() => {
  vi.stubEnv('VITE_GOOGLE_CLIENT_ID', '');
  vi.stubEnv('VITE_DEV_LOGIN', 'true');
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const failure = (status: number, code: string) => () =>
  Response.json({ error: { code, message: code } }, { status });

const success = () => Response.json({ user: { id: 4, name: 'Sam Sample', roles: ['member'] } });

/** Starts signed out; `signIn` answers both sign-in endpoints. */
function mockApi(signIn: () => Response) {
  const fetchMock = vi.fn<typeof fetch>(async (url) =>
    url === '/api/auth/me' ? failure(401, 'UNAUTHENTICATED')() : signIn(),
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function Picker() {
  const { state } = useLocation();
  return <p>Role picker from {(state as { from?: { pathname: string } }).from?.pathname}</p>;
}

function renderPage(state?: unknown) {
  render(
    <QueryClientProvider client={createQueryClient()}>
      <MemoryRouter initialEntries={[{ pathname: '/sign-in', state }]}>
        <AuthProvider>
          <Routes>
            <Route path="/sign-in" element={<SignInPage />} />
            <Route path="/" element={<p>Signed in home</p>} />
            <Route path="/ledger" element={<p>Ledger page</p>} />
            <Route path="/choose-role" element={<Picker />} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const memberButton = () => screen.findByRole('button', { name: 'Sign in as Member' });

test('shows the wordmark, the instruction and the five test sign-in choices', async () => {
  mockApi(success);
  renderPage();
  await memberButton();
  expect(screen.getByRole('heading', { name: 'Quorum' })).toBeInTheDocument();
  expect(screen.getByText('Sign in with your XU Google account')).toBeInTheDocument();
  expect(
    screen.getByRole('heading', { name: 'Test sign-in (this laptop only)' }),
  ).toBeInTheDocument();
  const buttons = screen.getAllByRole('button', { name: /^Sign in as/ });
  expect(buttons.map((button) => button.getAttribute('aria-label'))).toEqual([
    'Sign in as Member',
    'Sign in as Project head',
    'Sign in as Treasurer',
    'Sign in as Officer',
    'Sign in as Admin',
  ]);
  expect(buttons[1]).toHaveAccessibleDescription('Hana Head · edits their own projects');
});

test('hides the sample users unless VITE_DEV_LOGIN is true', async () => {
  vi.stubEnv('VITE_DEV_LOGIN', 'false');
  mockApi(success);
  renderPage();
  await screen.findByText('Sign in with your XU Google account');
  expect(screen.queryByRole('button', { name: /^Sign in as/ })).not.toBeInTheDocument();
});

test.each([
  ['Member', 'member.sample@my.xu.edu.ph'],
  ['Project head', 'head.sample@my.xu.edu.ph'],
])('the %s button signs in and lands on the home page', async (role, email) => {
  const fetchMock = mockApi(success);
  renderPage();
  await userEvent.click(await screen.findByRole('button', { name: `Sign in as ${role}` }));
  expect(await screen.findByText('Signed in home')).toBeInTheDocument();
  expect(fetchMock).toHaveBeenCalledWith(
    '/api/auth/dev-login',
    expect.objectContaining({ method: 'POST', body: JSON.stringify({ email }) }),
  );
});

test.each([
  ['WRONG_DOMAIN', 'USE YOUR XU ACCOUNT'],
  ['NOT_ON_ROSTER', 'ACCOUNT TURNED OFF·Ask an admin'],
  ['NOT_FOUND', 'SIGN-IN FAILED·Try again'],
])('explains a %s error', async (code, message) => {
  mockApi(failure(403, code));
  renderPage();
  await userEvent.click(await memberButton());
  await waitFor(() =>
    expect(screen.getAllByRole('alert').map((alert) => alert.textContent)).toContain(message),
  );
});

test('posts the Google credential', async () => {
  vi.stubEnv('VITE_GOOGLE_CLIENT_ID', 'client-123');
  vi.stubEnv('VITE_DEV_LOGIN', 'false');
  const initialize = vi.fn<GoogleIdentity['initialize']>();
  const renderButton = vi.fn<GoogleIdentity['renderButton']>();
  vi.stubGlobal('google', { accounts: { id: { initialize, renderButton } } });
  const fetchMock = mockApi(success);
  renderPage();
  await waitFor(() => expect(renderButton).toHaveBeenCalled());
  const options = initialize.mock.calls[0][0];
  expect(options.client_id).toBe('client-123');
  options.callback({ credential: 'id-token' });
  expect(await screen.findByText('Signed in home')).toBeInTheDocument();
  expect(fetchMock).toHaveBeenCalledWith(
    '/api/auth/google',
    expect.objectContaining({ body: JSON.stringify({ credential: 'id-token' }) }),
  );
});

test('offers Retry when the Google script does not load', async () => {
  vi.stubEnv('VITE_GOOGLE_CLIENT_ID', 'client-123');
  mockApi(success);
  renderPage();
  const script = () => document.querySelector('script[src*="accounts.google.com"]');
  await waitFor(() => expect(script()).not.toBeNull());
  fireEvent.error(script()!);
  await userEvent.click(await screen.findByRole('button', { name: 'Retry' }));
  expect(script()).not.toBeNull();
});

const switcher = () =>
  Response.json({
    user: { id: 4, name: 'Sam Sample', roles: ['member'], canSwitchRole: true },
  });

test('sends a user who can switch roles to the picker, carrying the wanted page', async () => {
  mockApi(switcher);
  renderPage({ from: { pathname: '/ledger' } });
  await userEvent.click(await memberButton());
  expect(await screen.findByText('Role picker from /ledger')).toBeInTheDocument();
});

test('sends everyone else to the wanted page', async () => {
  mockApi(success);
  renderPage({ from: { pathname: '/ledger' } });
  await userEvent.click(await memberButton());
  expect(await screen.findByText('Ledger page')).toBeInTheDocument();
});
