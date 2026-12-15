import { QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, expect, test, vi } from 'vitest';
import { ProjectPage } from '../../../pages/project-page';
import { createQueryClient } from '../../../lib/api';
import { AuthProvider } from '../../../lib/auth';
import type { DocType, Document as ProjectDocument, Extraction } from '../../../lib/types';
import type { ProjectWithFiles } from './types';

afterEach(() => {
  vi.unstubAllGlobals();
});

const maria = { id: 5, name: 'Maria Santos', email: 'maria@my.xu.edu.ph' };

function doc(id: number, docType: DocType, extra: Partial<ProjectDocument> = {}): ProjectDocument {
  return {
    id,
    projectId: 4,
    stage: 'pre',
    docType,
    version: 1,
    file: {
      id: `f${id}`,
      name: `${docType}.pdf`,
      mime: 'application/pdf',
      sizeBytes: 2048,
      url: `/api/files/f${id}`,
    },
    uploadedBy: maria,
    uploadedAt: '2026-10-02T00:00:00.000Z',
    auditStatus: 'not_required',
    auditedBy: null,
    auditedAt: null,
    auditNote: '',
    locked: false,
    superseded: false,
    ...extra,
  };
}

function budget(id: number, status: Extraction['status'], expense: number): Extraction {
  return {
    id,
    projectId: 4,
    documentId: 11,
    kind: 'budget',
    status,
    rows: [],
    warnings: [],
    totals: { fundingCentavos: 0, expenseCentavos: expense, returnedCentavos: 0 },
    createdBy: maria,
    createdAt: '2026-10-02T00:00:00.000Z',
    confirmedBy: null,
    confirmedAt: null,
  };
}

const detail: ProjectWithFiles = {
  id: 4,
  title: 'Intramurals',
  term: { id: 2, label: 'SY 2026-2027', startsOn: null, endsOn: null, isCurrent: true },
  venue: 'XU Gym',
  startsOn: null,
  endsOn: null,
  status: 'pre_event',
  head: maria,
  coHead: null,
  progress: {
    preDocs: 2,
    preDocsTotal: 3,
    postDocs: 0,
    postDocsTotal: 3,
    signaturesPre: 1,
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
  canAudit: false,
  documents: {
    pre: {
      project_proposal: null,
      budget_proposal: doc(11, 'budget_proposal', { auditStatus: 'pending' }),
      student_agreement: doc(12, 'student_agreement'),
    },
    post: { liquidation_report: null, documentation_report: null, evaluation: null },
  },
  signatures: [
    {
      package: 'pre',
      signatory: 'moderator',
      signedOn: '2026-10-05',
      photo: null,
      loggedBy: maria,
      loggedAt: '2026-10-05T00:00:00.000Z',
    },
  ],
  extractions: [budget(3, 'draft', 999900), budget(2, 'confirmed', 450000)],
};

function renderTab(overrides: Partial<ProjectWithFiles> = {}) {
  const project = { ...detail, ...overrides };
  const fetchMock = vi.fn<typeof fetch>(async (input) => {
    if (String(input) === '/api/auth/me') {
      return Response.json({
        user: { id: 3, name: 'Sam', email: 's@xu.edu.ph', roles: ['member'] },
      });
    }
    return Response.json(project);
  });
  vi.stubGlobal('fetch', fetchMock);
  render(
    <QueryClientProvider client={createQueryClient()}>
      <MemoryRouter initialEntries={['/projects/4/documents']}>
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

const slot = (name: string) => screen.findByRole('group', { name });

const sent = (fetchMock: ReturnType<typeof renderTab>, method: string) =>
  fetchMock.mock.calls.filter(([, init]) => init?.method === method);

test('a member sees no upload, audit or signature buttons', async () => {
  renderTab({ canEdit: false });
  const proposal = await slot('Project Proposal');
  expect(within(proposal).getByText('Not uploaded yet')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /upload/i })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Audit' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /log signature|undo/i })).not.toBeInTheDocument();
});

test('a hidden Student Agreement shows its details but no link', async () => {
  renderTab({
    canEdit: false,
    documents: {
      ...detail.documents,
      pre: {
        ...detail.documents.pre,
        student_agreement: doc(12, 'student_agreement', { file: null }),
      },
    },
  });
  const agreement = await slot('Student Agreement Form');
  expect(within(agreement).getByText('Officers and heads only')).toBeInTheDocument();
  expect(within(agreement).getByText(/Uploaded by Maria Santos/)).toBeInTheDocument();
  expect(within(agreement).queryByRole('link')).not.toBeInTheDocument();
});

test('uploading sends the slot docType with the file', async () => {
  const fetchMock = renderTab();
  const user = userEvent.setup();
  const proposal = await slot('Project Proposal');
  const file = new File(['%PDF'], 'proposal.pdf', { type: 'application/pdf' });
  await user.upload(proposal.querySelector<HTMLInputElement>('input[type="file"]')!, file);

  await waitFor(() => expect(sent(fetchMock, 'POST')).toHaveLength(1));
  const [url, init] = sent(fetchMock, 'POST')[0];
  expect(url).toBe('/api/projects/4/documents');
  const form = init?.body as FormData;
  expect(form.get('docType')).toBe('project_proposal');
  expect((form.get('file') as File).name).toBe('proposal.pdf');
});

test('post slots wait for approval and locked slots ask for a correction', async () => {
  renderTab({
    documents: {
      ...detail.documents,
      pre: {
        ...detail.documents.pre,
        budget_proposal: doc(11, 'budget_proposal', { auditStatus: 'audited', locked: true }),
      },
    },
  });
  const locked = await slot('Budget Proposal');
  expect(within(locked).getByText('Locked')).toBeInTheDocument();
  expect(within(locked).getByRole('button', { name: /upload correction/i })).toBeEnabled();
  const evaluation = await slot('Evaluation');
  expect(within(evaluation).getByRole('button', { name: /upload/i })).toBeDisabled();
  expect(
    within(evaluation).getByText('Uploads open once the project is approved.'),
  ).toBeInTheDocument();
});

test('the audit reserve is pre-filled from the confirmed budget figures', async () => {
  const fetchMock = renderTab({ canAudit: true });
  const user = userEvent.setup();
  await user.click(within(await slot('Budget Proposal')).getByRole('button', { name: 'Audit' }));
  const dialog = within(screen.getByRole('dialog'));
  expect(dialog.getByLabelText('Reserve amount (₱)')).toHaveValue('4,500.00');
  await user.click(dialog.getByRole('button', { name: 'Confirm audit' }));

  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  const [url, init] = sent(fetchMock, 'POST')[0];
  expect(url).toBe('/api/documents/11/audit');
  expect(JSON.parse(String(init?.body))).toEqual({
    decision: 'audited',
    reserveCentavos: 450000,
  });
});

test('logging a signature puts the chosen date', async () => {
  const fetchMock = renderTab();
  const user = userEvent.setup();
  await user.click(
    within(await slot('Pre-event signatures')).getByRole('button', {
      name: 'Log signature for President',
    }),
  );
  const dialog = within(screen.getByRole('dialog'));
  fireEvent.change(dialog.getByLabelText('Date signed'), { target: { value: '2026-10-07' } });
  await user.click(dialog.getByRole('button', { name: 'Save signature' }));

  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  const [url, init] = sent(fetchMock, 'PUT')[0];
  expect(url).toBe('/api/projects/4/signatures/pre/president');
  expect((init!.body as FormData).get('signedOn')).toBe('2026-10-07');
});
