import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { afterEach, expect, test, vi } from 'vitest';
import { createQueryClient } from '../../lib/api';
import { AuthProvider } from '../../lib/auth';
import type { LedgerEntry } from '../../lib/types';
import { LedgerPage } from '../../pages/ledger-page';
import type { LedgerEntryDetail } from './api';

afterEach(() => {
  vi.unstubAllGlobals();
});

const treasurer = { id: 2, name: 'Terry Treasurer', email: 'terry@my.xu.edu.ph' };

const entry: LedgerEntry = {
  id: 7,
  entryType: 'deduction',
  amountCentavos: 45000,
  category: 'equipment',
  description: 'Practice balls',
  occurredOn: '2026-11-03',
  project: { id: 4, title: 'Intramurals' },
  lineCount: 2,
  hasReceipt: true,
  balanceBeforeCentavos: 1000000,
  balanceAfterCentavos: 955000,
  reversesEntryId: null,
  reversedByEntryId: null,
  confirmedBy: treasurer,
  confirmedAt: '2026-11-03T08:00:00Z',
};

const detail: LedgerEntryDetail = {
  ...entry,
  lines: [
    {
      position: 1,
      particular: 'Baseballs',
      quantity: '2.00',
      unitPriceCentavos: 15000,
      amountCentavos: 30000,
      receipt: null,
    },
    {
      position: 2,
      particular: 'Softballs',
      quantity: '1.00',
      unitPriceCentavos: 15000,
      amountCentavos: 15000,
      receipt: null,
    },
  ],
  receipt: {
    id: 'abc',
    name: 'receipt.pdf',
    mime: 'application/pdf',
    sizeBytes: 100,
    url: '/api/files/abc',
  },
  createdBy: treasurer,
  extractionId: null,
};

function mockApi(items: LedgerEntry[]) {
  const fetchMock = vi.fn<typeof fetch>(async (input) => {
    const url = String(input);
    if (url === '/api/ledger/summary') {
      return Response.json({
        balanceCentavos: 955000,
        reservedCentavos: 1000000,
        availableCentavos: -45000,
        entryCount: items.length,
        lastEntryAt: null,
      });
    }
    if (url === '/api/terms') return Response.json([]);
    if (url === '/api/auth/me') return Response.json({ user: { ...treasurer, roles: ['member'] } });
    if (url === '/api/ledger/entries/7') return Response.json(detail);
    return Response.json({ items, page: 1, pageSize: 25, total: items.length });
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function CurrentUrl() {
  const { pathname, search } = useLocation();
  return <output data-testid="url">{pathname + search}</output>;
}

function renderAt(path: string) {
  render(
    <QueryClientProvider client={createQueryClient()}>
      <AuthProvider>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="ledger/:entryId?" element={<LedgerPage />} />
          </Routes>
          <CurrentUrl />
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  );
}

test('renders the summary and the entry rows', async () => {
  mockApi([entry]);
  renderAt('/ledger');
  const row = await screen.findByRole('link', { name: /Practice balls/ });
  expect(row).toHaveTextContent('Intramurals');
  expect(row).toHaveTextContent('−₱450.00');
  expect(await screen.findByText('₱10,000.00')).toBeInTheDocument();
  expect(screen.getByText('−₱450.00', { selector: '.text-deduct:not(.font-mono)' })).toBeVisible();
});

test('keeps the filters and the URL in step', async () => {
  const fetchMock = mockApi([entry]);
  const user = userEvent.setup();
  renderAt('/ledger?category=equipment');
  expect(screen.getByLabelText('Category')).toHaveValue('equipment');

  await user.click(screen.getByRole('tab', { name: 'Deductions' }));
  expect(screen.getByTestId('url')).toHaveTextContent('type=deduction');

  await user.type(screen.getByRole('searchbox', { name: 'Search entries' }), 'ball');
  await waitFor(() => expect(screen.getByTestId('url')).toHaveTextContent('q=ball'));
  await waitFor(() =>
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/ledger/entries?q=ball&type=deduction&category=equipment&page=1&pageSize=25',
      expect.anything(),
    ),
  );
  // Debounced: no request went out for the half-typed word.
  expect(fetchMock.mock.calls.some(([url]) => String(url).includes('q=bal&'))).toBe(false);
});

test('opens the drawer from a deep link, and closing returns to the list', async () => {
  mockApi([entry]);
  const user = userEvent.setup();
  renderAt('/ledger/7?type=deduction');
  const drawer = within(screen.getByRole('dialog', { name: 'Entry #7' }));
  const table = within(await drawer.findByRole('table', { name: 'Itemized lines' }));
  expect(table.getByRole('row', { name: /Total/ })).toHaveTextContent('₱450.00');
  expect(drawer.getByRole('link', { name: 'receipt.pdf' })).toHaveAttribute(
    'href',
    '/api/files/abc',
  );
  expect(drawer.getByText('₱10,000.00 → ₱9,550.00')).toBeInTheDocument();

  await user.click(drawer.getByRole('button', { name: 'Close' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.getByTestId('url')).toHaveTextContent('/ledger?type=deduction');
});

test('shows the empty state when there are no entries', async () => {
  mockApi([]);
  renderAt('/ledger');
  expect(await screen.findByText('No entries yet.')).toBeInTheDocument();
});
