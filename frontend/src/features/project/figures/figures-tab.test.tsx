import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, expect, test, vi } from 'vitest';
import { createQueryClient } from '../../../lib/api';
import { AuthProvider } from '../../../lib/auth';
import type { Document as ProjectDocument, Extraction, LedgerEntry } from '../../../lib/types';
import { ProjectPage } from '../../../pages/project-page';
import type { ProjectWithFiles } from '../documents/types';

afterEach(() => {
  vi.unstubAllGlobals();
});

const maria = { id: 5, name: 'Maria Santos', email: 'maria@my.xu.edu.ph' };

const draft: Extraction = {
  id: 7,
  projectId: 4,
  documentId: null,
  kind: 'liquidation',
  status: 'draft',
  rows: [
    {
      type: 'funding',
      particular: 'Member counterparts',
      category: 'participant_counterpart',
      quantity: '10.00',
      unitPriceCentavos: 10000,
      amountCentavos: 100000,
    },
    {
      type: 'expense',
      particular: 'Baseballs',
      category: 'equipment',
      quantity: '2.00',
      unitPriceCentavos: 15050,
      amountCentavos: 30100,
    },
    {
      type: 'expense',
      particular: 'Field fee',
      category: 'fees',
      quantity: '1.00',
      unitPriceCentavos: 50000,
      amountCentavos: 50000,
    },
    {
      type: 'returned',
      particular: 'Unspent cash',
      category: 'returned_cash',
      quantity: '1.00',
      unitPriceCentavos: 19900,
      amountCentavos: 19900,
    },
  ],
  warnings: ['Row 7: quantity is not a number'],
  totals: { fundingCentavos: 100000, expenseCentavos: 80100, returnedCentavos: 19900 },
  createdBy: maria,
  createdAt: '2026-10-02T00:00:00.000Z',
  confirmedBy: null,
  confirmedAt: null,
};

function budgetFile(name: string, mime: string): ProjectDocument {
  return {
    id: 11,
    projectId: 4,
    stage: 'pre',
    docType: 'budget_proposal',
    version: 1,
    file: { id: 'f11', name, mime, sizeBytes: 2048, url: '/api/files/f11' },
    uploadedBy: maria,
    uploadedAt: '2026-10-02T00:00:00.000Z',
    auditStatus: 'pending',
    auditedBy: null,
    auditedAt: null,
    auditNote: '',
    locked: false,
    superseded: false,
  };
}

function entry(id: number, entryType: LedgerEntry['entryType'], description: string): LedgerEntry {
  return {
    id,
    entryType,
    amountCentavos: 100,
    category: 'other',
    description,
    occurredOn: '2026-10-09',
    project: { id: 4, title: 'Intramurals' },
    lineCount: 1,
    hasReceipt: false,
    balanceBeforeCentavos: 0,
    balanceAfterCentavos: 0,
    reversesEntryId: null,
    reversedByEntryId: null,
    confirmedBy: maria,
    confirmedAt: '2026-10-09T00:00:00.000Z',
  };
}

const detail: ProjectWithFiles = {
  id: 4,
  title: 'Intramurals',
  term: { id: 2, label: 'SY 2026-2027', startsOn: null, endsOn: null, isCurrent: true },
  venue: 'XU Gym',
  startsOn: null,
  endsOn: null,
  status: 'post_event',
  head: maria,
  coHead: null,
  progress: {
    preDocs: 3,
    preDocsTotal: 3,
    postDocs: 0,
    postDocsTotal: 3,
    signaturesPre: 3,
    signaturesPost: 0,
  },
  description: '',
  executionNotes: '',
  budgetGapNotes: '',
  createdBy: maria,
  createdAt: '2026-10-01T00:00:00.000Z',
  updatedAt: '2026-10-01T00:00:00.000Z',
  reserve: null,
  checklist: { pre: [], post: [] },
  ledgerEntryIds: [],
  canEdit: true,
  canAudit: true,
  documents: {
    pre: { project_proposal: null, budget_proposal: null, student_agreement: null },
    post: { liquidation_report: null, documentation_report: null, evaluation: null },
  },
  signatures: [],
  extractions: [draft],
};

type Write = (url: string) => Response;

function renderTab(overrides: Partial<ProjectWithFiles> = {}, write?: Write) {
  const project = { ...detail, ...overrides };
  const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
    const url = String(input);
    if (url === '/api/auth/me') {
      return Response.json({
        user: { id: 3, name: 'Sam', email: 's@xu.edu.ph', roles: ['member'] },
      });
    }
    if (init?.method !== 'GET' && write) return write(url);
    return Response.json(project);
  });
  vi.stubGlobal('fetch', fetchMock);
  render(
    <QueryClientProvider client={createQueryClient()}>
      <MemoryRouter initialEntries={['/projects/4/figures']}>
        <AuthProvider>
          <Routes>
            <Route path="projects/:projectId/*" element={<ProjectPage />} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return fetchMock;
}

const figures = () => screen.findByRole('region', { name: 'Liquidation figures' });

const sent = (fetchMock: ReturnType<typeof renderTab>, method: string) =>
  fetchMock.mock.calls
    .filter(([, init]) => init?.method === method)
    .map(([url, init]) => ({
      url: String(url),
      body: init?.body === undefined ? undefined : JSON.parse(String(init.body)),
    }));

test('rows are grouped with a subtotal per group', async () => {
  renderTab();
  const view = within(await figures());
  expect(view.getByRole('table', { name: 'Funding ₱1,000.00' })).toBeInTheDocument();
  const expenses = view.getByRole('table', { name: 'Expenses ₱801.00' });
  expect(within(expenses).getByText('Baseballs')).toBeInTheDocument();
  expect(within(expenses).getByText('Field fee')).toBeInTheDocument();
  expect(view.getByRole('table', { name: 'Returned ₱199.00' })).toBeInTheDocument();
  expect(view.getByText('Row 7: quantity is not a number')).toBeInTheDocument();
  expect(view.getByText('Total expenses')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Download budget template' })).toHaveAttribute(
    'href',
    '/api/templates/budget.xlsx',
  );
});

test('a member sees a draft read-only', async () => {
  renderTab({ canEdit: false, canAudit: false });
  const view = within(await figures());
  expect(view.getByText('Waiting for treasurer')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Read figures' })).not.toBeInTheDocument();
  expect(view.queryByRole('button')).not.toBeInTheDocument();
});

test('the treasurer edits rows and saves them with PATCH', async () => {
  const fetchMock = renderTab({}, () => Response.json(draft));
  const user = userEvent.setup();
  const view = within(await figures());
  await user.click(view.getByRole('button', { name: 'Edit rows' }));
  expect(view.queryByRole('button', { name: 'Confirm figures' })).not.toBeInTheDocument();

  await user.click(view.getByRole('button', { name: 'Remove row 4' }));
  const row = within(view.getByRole('group', { name: 'Row 2' }));
  await user.clear(row.getByLabelText('Quantity'));
  await user.type(row.getByLabelText('Quantity'), '2.5');
  await user.click(view.getByRole('button', { name: 'Save rows' }));

  await waitFor(() => expect(sent(fetchMock, 'PATCH')).toHaveLength(1));
  const [{ url, body }] = sent(fetchMock, 'PATCH');
  expect(url).toBe('/api/extractions/7');
  expect(body.rows).toHaveLength(3);
  expect(body.rows[1]).toEqual({
    type: 'expense',
    particular: 'Baseballs',
    category: 'equipment',
    quantity: '2.5',
    unitPriceCentavos: 15050,
    amountCentavos: 37625,
  });
});

test('confirming a liquidation lists the entries, posts them and links to each', async () => {
  const fetchMock = renderTab({}, () =>
    Response.json({
      extraction: { ...draft, status: 'confirmed' },
      entries: [
        entry(21, 'addition', 'Funds received · Intramurals'),
        entry(22, 'deduction', 'Expenses · Intramurals'),
        entry(23, 'addition', 'Returned cash · Intramurals'),
      ],
    }),
  );
  const user = userEvent.setup();
  const view = within(await figures());
  await user.clear(view.getByLabelText('Posting date'));
  await user.type(view.getByLabelText('Posting date'), '2026-10-09');
  await user.click(view.getByRole('button', { name: 'Confirm figures' }));

  const dialog = within(screen.getByRole('dialog'));
  expect(dialog.getByText('+₱1,000.00')).toBeInTheDocument();
  expect(dialog.getByText('−₱801.00')).toBeInTheDocument();
  expect(dialog.getByText('+₱199.00')).toBeInTheDocument();
  expect(sent(fetchMock, 'POST')).toHaveLength(0);
  await user.click(dialog.getByRole('button', { name: 'Confirm figures' }));

  expect(await screen.findByText('Posted · 3 entries')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /Expenses · Intramurals/ })).toHaveAttribute(
    'href',
    '/ledger/22',
  );
  expect(sent(fetchMock, 'POST')).toEqual([
    { url: '/api/extractions/7/confirm', body: { occurredOn: '2026-10-09' } },
  ]);
});

test('an already confirmed liquidation shows the server message', async () => {
  renderTab({}, () =>
    Response.json(
      { error: { code: 'CONFLICT', message: 'A liquidation is already confirmed' } },
      { status: 409 },
    ),
  );
  const user = userEvent.setup();
  const view = within(await figures());
  await user.click(view.getByRole('button', { name: 'Confirm figures' }));
  await user.click(
    within(screen.getByRole('dialog')).getByRole('button', { name: 'Confirm figures' }),
  );

  expect(await view.findByText('A liquidation is already confirmed')).toBeInTheDocument();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

test('discard posts to the discard endpoint', async () => {
  const fetchMock = renderTab({}, () => Response.json({ ...draft, status: 'discarded' }));
  const user = userEvent.setup();
  await user.click(within(await figures()).getByRole('button', { name: 'Discard' }));
  await waitFor(() => expect(sent(fetchMock, 'POST')).toHaveLength(1));
  expect(sent(fetchMock, 'POST')[0].url).toBe('/api/extractions/7/discard');
});

test('an uploaded spreadsheet is read through its document', async () => {
  const fetchMock = renderTab(
    {
      extractions: [],
      documents: {
        ...detail.documents,
        pre: {
          ...detail.documents.pre,
          budget_proposal: budgetFile('budget.csv', 'text/csv'),
        },
      },
    },
    () => Response.json(draft, { status: 201 }),
  );
  const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: 'Read figures' }));
  await user.click(screen.getByRole('button', { name: 'Read uploaded file' }));
  await waitFor(() => expect(sent(fetchMock, 'POST')).toHaveLength(1));
  expect(sent(fetchMock, 'POST')[0]).toEqual({
    url: '/api/documents/11/extractions',
    body: { kind: 'budget' },
  });
});

test('a PDF is typed in manually', async () => {
  const fetchMock = renderTab(
    {
      canAudit: false,
      extractions: [],
      documents: {
        ...detail.documents,
        pre: {
          ...detail.documents.pre,
          budget_proposal: budgetFile('budget.pdf', 'application/pdf'),
        },
      },
    },
    () => Response.json(draft, { status: 201 }),
  );
  const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: 'Read figures' }));
  expect(screen.getByText('PDF · enter figures manually')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Read uploaded file' })).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Enter manually' }));
  await user.type(screen.getByLabelText('Particular'), 'Snacks');
  await user.type(screen.getByLabelText('Unit price (₱)'), '1,250.5');
  await user.click(screen.getByRole('button', { name: 'Save figures' }));

  await waitFor(() => expect(sent(fetchMock, 'POST')).toHaveLength(1));
  expect(sent(fetchMock, 'POST')[0]).toEqual({
    url: '/api/projects/4/extractions',
    body: {
      kind: 'budget',
      documentId: 11,
      rows: [
        {
          type: 'expense',
          particular: 'Snacks',
          category: 'project_expense',
          quantity: '1',
          unitPriceCentavos: 125050,
          amountCentavos: 125050,
        },
      ],
    },
  });
});
