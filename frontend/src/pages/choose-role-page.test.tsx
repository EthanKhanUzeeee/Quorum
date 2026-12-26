import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, expect, test, vi } from 'vitest';
import { createQueryClient } from '../lib/api';
import { AuthProvider, useAuth } from '../lib/auth';
import { ChooseRolePage } from './choose-role-page';

afterEach(() => {
  vi.unstubAllGlobals();
});

const sam = { id: 4, name: 'Sam Sample', roles: ['member'], canSwitchRole: true };

function mockApi({ canSwitchRole = true, fail = false } = {}) {
  let user = { ...sam, canSwitchRole };
  const fetchMock = vi.fn<typeof fetch>(async (url, init) => {
    if (url === '/api/auth/me') return Response.json({ user });
    if (fail) {
      return Response.json({ error: { code: 'FORBIDDEN', message: 'no' } }, { status: 403 });
    }
    const { role } = JSON.parse(String(init?.body)) as { role: string };
    user = { ...user, roles: [role] };
    return Response.json({ user });
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

// The real route sits inside RequireAuth, which waits for the signed-in user.
function SignedIn() {
  return useAuth().user ? <ChooseRolePage /> : null;
}

function renderPage(state?: unknown) {
  render(
    <QueryClientProvider client={createQueryClient()}>
      <MemoryRouter initialEntries={[{ pathname: '/choose-role', state }]}>
        <AuthProvider>
          <Routes>
            <Route path="/choose-role" element={<SignedIn />} />
            <Route path="/" element={<p>Home page</p>} />
            <Route path="/ledger" element={<p>Ledger page</p>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const button = (role: string) => screen.findByRole('button', { name: `Enter as ${role}` });

test('redirects home when the user cannot switch roles', async () => {
  mockApi({ canSwitchRole: false });
  renderPage();
  expect(await screen.findByText('Home page')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /^Enter as/ })).not.toBeInTheDocument();
});

test('shows the five choices in order and marks the current role', async () => {
  mockApi();
  renderPage();
  await button('Member');
  expect(screen.getByRole('heading', { name: 'Choose how to enter' })).toBeInTheDocument();
  const buttons = screen.getAllByRole('button', { name: /^Enter as/ });
  expect(buttons.map((item) => item.getAttribute('aria-label'))).toEqual([
    'Enter as Member',
    'Enter as Project head',
    'Enter as Treasurer',
    'Enter as Officer',
    'Enter as Admin',
  ]);
  expect(buttons[0]).toHaveTextContent('Current');
  expect(screen.getAllByText('Current')).toHaveLength(1);
});

test.each([
  ['Member', 'member'],
  ['Treasurer', 'treasurer'],
  ['Officer', 'officer'],
  ['Admin', 'admin'],
])('%s posts its role and returns to the wanted page', async (label, role) => {
  const fetchMock = mockApi();
  renderPage({ from: { pathname: '/ledger' } });
  await userEvent.click(await button(label));
  expect(await screen.findByText('Ledger page')).toBeInTheDocument();
  expect(fetchMock).toHaveBeenCalledWith(
    '/api/auth/switch-role',
    expect.objectContaining({ method: 'POST', body: JSON.stringify({ role }) }),
  );
});

test('Project head posts member and goes to the dashboard', async () => {
  const fetchMock = mockApi();
  renderPage({ from: { pathname: '/ledger' } });
  await userEvent.click(await button('Project head'));
  expect(await screen.findByText('Home page')).toBeInTheDocument();
  expect(fetchMock).toHaveBeenCalledWith(
    '/api/auth/switch-role',
    expect.objectContaining({ body: JSON.stringify({ role: 'member' }) }),
  );
});

test('shows an error and stays when the switch fails', async () => {
  mockApi({ fail: true });
  renderPage();
  await userEvent.click(await button('Officer'));
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not switch role');
  expect(await button('Officer')).toBeEnabled();
});
