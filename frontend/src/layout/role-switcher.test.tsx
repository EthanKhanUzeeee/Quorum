import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test, vi } from 'vitest';
import { AuthProvider } from '../lib/auth';
import type { User } from '../lib/types';
import { RoleSwitcher } from './role-switcher';

afterEach(() => vi.unstubAllGlobals());

function userWith(canSwitchRole: boolean, roles: User['roles'] = ['admin', 'officer']): User {
  return {
    id: 1,
    email: 'owner@my.xu.edu.ph',
    name: 'Owner',
    roles,
    joinedTermId: null,
    active: true,
    lastLoginAt: null,
    canSwitchRole,
  };
}

function setup(user: User, switchStatus = 200) {
  let me = user;
  const fetchMock = vi.fn<typeof fetch>(async (url, init) => {
    if (url === '/api/auth/switch-role') {
      if (switchStatus !== 200) {
        return Response.json(
          { error: { code: 'FORBIDDEN', message: 'No' } },
          { status: switchStatus },
        );
      }
      me = userWith(user.canSwitchRole, ['member']);
      return Response.json({ user: me });
    }
    if (url === '/api/auth/me') return Response.json({ user: me });
    throw new Error(`unexpected ${String(url)} ${init?.method ?? 'GET'}`);
  });
  vi.stubGlobal('fetch', fetchMock);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const invalidate = vi.spyOn(client, 'invalidateQueries');
  render(
    <QueryClientProvider client={client}>
      <AuthProvider>
        <RoleSwitcher />
      </AuthProvider>
    </QueryClientProvider>,
  );
  return { fetchMock, invalidate };
}

test('is hidden when the user cannot switch role', async () => {
  const { fetchMock } = setup(userWith(false));
  await waitFor(() => expect(fetchMock).toHaveBeenCalled());
  await new Promise((resolve) => setTimeout(resolve, 20));
  expect(screen.queryByLabelText('Switch role')).not.toBeInTheDocument();
});

test('shows the four roles and marks the current one when allowed', async () => {
  setup(userWith(true));
  const select = await screen.findByLabelText('Switch role');
  expect(select).toHaveValue('admin');
  expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
    'Member',
    'Treasurer',
    'Officer',
    'Admin (current)',
  ]);
});

test('choosing a role posts it and refreshes the user and cached data', async () => {
  const { fetchMock, invalidate } = setup(userWith(true));
  const select = await screen.findByLabelText('Switch role');
  await userEvent.selectOptions(select, 'member');
  await waitFor(() => expect(screen.getByLabelText('Switch role')).toHaveValue('member'));
  const call = fetchMock.mock.calls.find(([url]) => url === '/api/auth/switch-role');
  expect(call?.[1]?.method).toBe('POST');
  expect(JSON.parse(String(call?.[1]?.body))).toEqual({ role: 'member' });
  expect(invalidate).toHaveBeenCalledWith();
});

test('shows the inline error when the switch fails', async () => {
  setup(userWith(true), 403);
  await userEvent.selectOptions(await screen.findByLabelText('Switch role'), 'member');
  expect(await screen.findByRole('alert')).toHaveTextContent('Switch failed');
  expect(screen.getByLabelText('Switch role')).toHaveValue('admin');
});
