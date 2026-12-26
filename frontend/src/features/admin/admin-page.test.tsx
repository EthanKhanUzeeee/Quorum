import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, expect, test, vi } from 'vitest';
import { AppRoutes } from '../../app';
import { createQueryClient } from '../../lib/api';
import { AuthProvider } from '../../lib/auth';
import type { Role, Term, User } from '../../lib/types';
import { emailError } from './form';

afterEach(() => {
  vi.unstubAllGlobals();
});

const terms: Term[] = [
  { id: 2, label: 'SY 2026-2027', startsOn: null, endsOn: null, isCurrent: true },
  { id: 1, label: 'SY 2025-2026', startsOn: '2025-08-01', endsOn: '2026-05-31', isCurrent: false },
];

const ana: User = {
  id: 7,
  email: 'ana@my.xu.edu.ph',
  name: 'Ana Cruz',
  roles: ['admin'],
  joinedTermId: 2,
  active: true,
  lastLoginAt: null,
  canSwitchRole: false,
};

function mockApi(role: Role) {
  const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
    const url = String(input);
    if (url === '/api/auth/me') {
      return Response.json({ user: { id: 3, name: 'Sam', email: 's@xu.edu.ph', roles: [role] } });
    }
    if (init?.method === 'PATCH' && url === '/api/users/7') {
      return Response.json(
        { error: { code: 'CONFLICT', message: 'Keep at least one admin' } },
        { status: 409 },
      );
    }
    if (init?.method === 'PATCH') return Response.json({ ...terms[1], isCurrent: true });
    if (init?.method === 'POST') return Response.json(ana, { status: 201 });
    if (url === '/api/terms') return Response.json(terms);
    return Response.json({ items: [ana], page: 1, pageSize: 50, total: 1 });
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function renderAt(path: string) {
  render(
    <QueryClientProvider client={createQueryClient()}>
      <MemoryRouter initialEntries={[path]}>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const sent = (fetchMock: ReturnType<typeof mockApi>, method: string) =>
  fetchMock.mock.calls.filter(([, init]) => init?.method === method);

test('only XU domains pass the email check', () => {
  expect(emailError('a@my.xu.edu.ph')).toBeUndefined();
  expect(emailError(' B@XU.edu.ph ')).toBeUndefined();
  expect(emailError('')).toBeDefined();
  expect(emailError('a@gmail.com')).toBeDefined();
  expect(emailError('a@xu.edu.ph.evil.com')).toBeDefined();
  expect(emailError('a@notxu.edu.ph')).toBeDefined();
});

test('add person rejects a non-XU email, then posts', async () => {
  const fetchMock = mockApi('admin');
  const user = userEvent.setup();
  renderAt('/admin/roster');
  await user.click(await screen.findByRole('button', { name: 'Add person' }));
  const dialog = within(screen.getByRole('dialog'));
  const submit = dialog.getByRole('button', { name: 'Add person' });
  await dialog.findByRole('option', { name: 'SY 2026-2027' });

  await user.type(dialog.getByLabelText('Email'), 'lee@gmail.com');
  await user.click(submit);
  expect(dialog.getByText('Use an @my.xu.edu.ph or @xu.edu.ph email')).toBeInTheDocument();
  expect(sent(fetchMock, 'POST')).toHaveLength(0);

  await user.clear(dialog.getByLabelText('Email'));
  await user.type(dialog.getByLabelText('Email'), 'Lee@my.xu.edu.ph');
  await user.click(submit);
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(JSON.parse(String(sent(fetchMock, 'POST')[0][1]?.body))).toEqual({
    email: 'lee@my.xu.edu.ph',
    roles: ['member'],
    joinedTermId: 2,
  });
});

test('removing the last admin shows the 409 message inline', async () => {
  const fetchMock = mockApi('admin');
  const user = userEvent.setup();
  renderAt('/admin/roster');
  await user.click(await screen.findByRole('button', { name: 'Edit Ana Cruz' }));
  const dialog = within(screen.getByRole('dialog'));

  await user.click(dialog.getByRole('switch', { name: 'Active' }));
  await user.click(dialog.getByRole('button', { name: 'Save changes' }));

  expect(await dialog.findByRole('alert')).toHaveTextContent('Keep at least one admin');
  expect(JSON.parse(String(sent(fetchMock, 'PATCH')[0][1]?.body))).toEqual({ active: false });
});

test('set current confirms, then patches isCurrent true', async () => {
  const fetchMock = mockApi('admin');
  const user = userEvent.setup();
  renderAt('/admin/terms');
  await user.click(await screen.findByRole('button', { name: 'Set SY 2025-2026 as current' }));
  expect(sent(fetchMock, 'PATCH')).toHaveLength(0);

  const dialog = within(screen.getByRole('dialog'));
  await user.click(dialog.getByRole('button', { name: 'Set current term' }));

  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  const [url, init] = sent(fetchMock, 'PATCH')[0];
  expect(String(url)).toBe('/api/terms/1');
  expect(JSON.parse(String(init?.body))).toEqual({ isCurrent: true });
});

test('a non-admin never reaches the page', async () => {
  const fetchMock = mockApi('officer');
  renderAt('/admin/roster');
  expect(await screen.findByRole('heading', { name: 'No access' })).toBeInTheDocument();
  expect(screen.queryByRole('tab', { name: 'Roster' })).not.toBeInTheDocument();
  const urls = fetchMock.mock.calls.map(([input]) => String(input));
  expect(urls.filter((url) => url.startsWith('/api/users'))).toHaveLength(0);
});
