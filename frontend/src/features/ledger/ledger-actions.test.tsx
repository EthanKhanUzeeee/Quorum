import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, expect, test, vi } from 'vitest';
import { createQueryClient } from '../../lib/api';
import { AuthProvider } from '../../lib/auth';
import type { Role } from '../../lib/types';
import { LedgerPage } from '../../pages/ledger-page';
import type { LedgerEntryDetail } from './api';
import { lineCentavos, linesTotal, parseHundredths } from './entry-form';

afterEach(() => {
  vi.unstubAllGlobals();
});

const terry = { id: 2, name: 'Terry Treasurer', email: 'terry@my.xu.edu.ph' };

function detail(id: number, change: Partial<LedgerEntryDetail> = {}): LedgerEntryDetail {
  return {
    id,
    entryType: 'deduction',
    amountCentavos: 45000,
    category: 'equipment',
    description: `Entry number ${id}`,
    occurredOn: '2026-11-03',
    project: null,
    lineCount: 0,
    hasReceipt: false,
    balanceBeforeCentavos: 1000000,
    balanceAfterCentavos: 955000,
    reversesEntryId: null,
    reversedByEntryId: null,
    confirmedBy: terry,
    confirmedAt: '2026-11-03T08:00:00Z',
    lines: [],
    receipt: null,
    createdBy: terry,
    extractionId: null,
    ...change,
  };
}

type Options = { roles?: Role[]; entryCount?: number; post?: () => Response };

function mockApi({ roles = ['treasurer'], entryCount = 1, post }: Options = {}) {
  const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
    const url = String(input);
    if (url === '/api/auth/me') return Response.json({ user: { ...terry, roles } });
    if (url === '/api/ledger/summary') {
      return Response.json({
        balanceCentavos: 955000,
        reservedCentavos: 0,
        availableCentavos: 955000,
        entryCount,
        lastEntryAt: null,
      });
    }
    if (url === '/api/terms') {
      return Response.json([
        { id: 3, label: 'AY 2026', startsOn: null, endsOn: null, isCurrent: true },
      ]);
    }
    if (url.startsWith('/api/projects?')) {
      return Response.json({
        items: [{ id: 4, title: 'Intramurals' }],
        page: 1,
        pageSize: 100,
        total: 1,
      });
    }
    if (url === '/api/files') {
      return Response.json(
        {
          id: 'file-1',
          name: 'or.pdf',
          mime: 'application/pdf',
          sizeBytes: 1,
          url: '/api/files/file-1',
        },
        { status: 201 },
      );
    }
    if (init?.method === 'POST') return post?.() ?? Response.json(detail(8), { status: 201 });
    if (url === '/api/ledger/entries/7') return Response.json(detail(7));
    if (url === '/api/ledger/entries/8') {
      return Response.json(detail(8, { category: 'reversal', reversesEntryId: 7 }));
    }
    return Response.json({ items: [], page: 1, pageSize: 25, total: 0 });
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function renderAt(path: string) {
  render(
    <QueryClientProvider client={createQueryClient()}>
      <AuthProvider>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="ledger/:entryId?" element={<LedgerPage />} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  );
}

async function openForm(user: UserEvent) {
  await user.click(await screen.findByRole('button', { name: 'Add entry' }));
  return within(screen.getByRole('dialog', { name: 'Add entry' }));
}

function posted(fetchMock: ReturnType<typeof mockApi>, url: string): unknown[] {
  return fetchMock.mock.calls
    .filter(([input, init]) => String(input) === url && init?.method === 'POST')
    .map(([, init]) => JSON.parse(String(init?.body)));
}

test('computes money in integer centavos', () => {
  expect(parseHundredths('1,234.5')).toBe(123450);
  expect(parseHundredths('0.10')).toBe(10);
  expect(parseHundredths('1.005')).toBeNull();
  expect(parseHundredths('-1')).toBeNull();
  expect(parseHundredths('1,23')).toBeNull();
  expect(lineCentavos('3', '0.10')).toBe(30);
  // Half a centavo rounds up, as on the server.
  expect(lineCentavos('0.5', '0.01')).toBe(1);
  expect(lineCentavos('0', '5')).toBeNull();
  expect(linesTotal([{ key: 1, particular: 'a', quantity: '3', unitPrice: '0.10' }])).toBe(30);
});

test('posts itemized lines with a receipt and project, then opens the new entry', async () => {
  const fetchMock = mockApi();
  const user = userEvent.setup();
  renderAt('/ledger');
  const form = await openForm(user);

  await user.click(form.getByRole('tab', { name: 'Deduction' }));
  await user.selectOptions(form.getByLabelText('Category'), 'equipment');
  await user.type(form.getByLabelText('Description'), 'Tape');
  await form.findByRole('option', { name: 'Intramurals' });
  await user.selectOptions(form.getByLabelText('Project (optional)'), '4');
  await user.click(form.getByRole('tab', { name: 'Itemized lines' }));
  const line = within(form.getByRole('group', { name: 'Line 1' }));
  await user.type(line.getByLabelText('Particular'), 'Grip tape');
  await user.clear(line.getByLabelText('Quantity'));
  await user.type(line.getByLabelText('Quantity'), '3');
  await user.type(line.getByLabelText('Unit price (₱)'), '0.10');
  expect(form.getByRole('status', { name: 'Lines total' })).toHaveTextContent('₱0.30');

  const file = new File(['x'], 'or.pdf', { type: 'application/pdf' });
  await user.upload(document.querySelector<HTMLInputElement>('input[type="file"]')!, file);
  await form.findByText('or.pdf');
  await user.click(form.getByRole('button', { name: 'Save entry' }));

  expect(await screen.findByRole('dialog', { name: 'Entry #8' })).toBeInTheDocument();
  expect(screen.queryByRole('dialog', { name: 'Add entry' })).not.toBeInTheDocument();
  expect(posted(fetchMock, '/api/ledger/entries')).toEqual([
    {
      entryType: 'deduction',
      category: 'equipment',
      description: 'Tape',
      occurredOn: new Date().toLocaleDateString('en-CA'),
      projectId: 4,
      receiptFileId: 'file-1',
      lines: [{ particular: 'Grip tape', quantity: '3', unitPriceCentavos: 10 }],
    },
  ]);
});

test('checks the form before sending anything', async () => {
  const fetchMock = mockApi();
  const user = userEvent.setup();
  renderAt('/ledger');
  const form = await openForm(user);
  await user.type(form.getByLabelText('Amount (₱)'), '1.005');
  await user.click(form.getByRole('button', { name: 'Save entry' }));

  expect(form.getByLabelText('Category')).toHaveAccessibleDescription('Choose a category');
  expect(form.getByLabelText('Description')).toHaveAccessibleDescription('Required');
  expect(form.getByLabelText('Amount (₱)')).toBeInvalid();
  expect(posted(fetchMock, '/api/ledger/entries')).toEqual([]);
});

test('shows the server field errors on their inputs', async () => {
  mockApi({
    post: () =>
      Response.json(
        {
          error: {
            code: 'VALIDATION',
            message: 'Invalid request',
            fields: { description: 'Too vague', amountCentavos: 'Too big' },
          },
        },
        { status: 400 },
      ),
  });
  const user = userEvent.setup();
  renderAt('/ledger');
  const form = await openForm(user);
  await user.selectOptions(form.getByLabelText('Category'), 'dues');
  await user.type(form.getByLabelText('Description'), 'x');
  await user.type(form.getByLabelText('Amount (₱)'), '5');
  await user.click(form.getByRole('button', { name: 'Save entry' }));

  await waitFor(() =>
    expect(form.getByLabelText('Description')).toHaveAccessibleDescription('Too vague'),
  );
  expect(form.getByLabelText('Amount (₱)')).toHaveAccessibleDescription('Too big');
});

test.each([
  [0, true],
  [1, false],
])('with %i entries, offers an opening balance: %s', async (entryCount, offered) => {
  mockApi({ entryCount });
  const user = userEvent.setup();
  renderAt('/ledger');
  await screen.findByRole('region', { name: 'Balance summary' });
  const form = await openForm(user);
  expect(form.queryByRole('option', { name: 'Opening balance' }) !== null).toBe(offered);
  expect(form.queryByRole('option', { name: 'Reversal' })).not.toBeInTheDocument();
});

test('hides both actions from a member', async () => {
  mockApi({ roles: ['member'] });
  renderAt('/ledger/7');
  const drawer = within(screen.getByRole('dialog', { name: 'Entry #7' }));
  await drawer.findByText('Entry number 7');
  expect(screen.queryByRole('button', { name: 'Add entry' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Reverse entry' })).not.toBeInTheDocument();
});

test('reverses an entry with a reason and shows the new one', async () => {
  const fetchMock = mockApi();
  const user = userEvent.setup();
  renderAt('/ledger/7');
  await user.click(await screen.findByRole('button', { name: 'Reverse entry' }));
  const confirm = within(screen.getByRole('dialog', { name: 'Reverse entry #7' }));

  await user.click(confirm.getByRole('button', { name: 'Confirm reversal' }));
  expect(confirm.getByLabelText('Reason')).toHaveAccessibleDescription('Required');
  await user.type(confirm.getByLabelText('Reason'), ' Wrong amount ');
  await user.click(confirm.getByRole('button', { name: 'Confirm reversal' }));

  const drawer = within(await screen.findByRole('dialog', { name: 'Entry #8' }));
  expect(posted(fetchMock, '/api/ledger/entries/7/reverse')).toEqual([{ reason: 'Wrong amount' }]);
  // A reversal cannot be reversed again.
  await drawer.findByText('Entry number 8');
  expect(screen.queryByRole('button', { name: 'Reverse entry' })).not.toBeInTheDocument();
});
