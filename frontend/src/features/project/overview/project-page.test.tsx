import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, expect, test, vi } from 'vitest';
import { ProjectPage } from '../../../pages/project-page';
import { createQueryClient } from '../../../lib/api';
import { AuthProvider } from '../../../lib/auth';
import type { EditLog, Role } from '../../../lib/types';
import type { ProjectDetail } from '../use-project';

afterEach(() => {
  vi.unstubAllGlobals();
});

const maria = { id: 5, name: 'Maria Santos', email: 'maria@my.xu.edu.ph' };

const detail: ProjectDetail = {
  id: 4,
  title: 'Intramurals',
  term: { id: 2, label: 'SY 2026-2027', startsOn: null, endsOn: null, isCurrent: true },
  venue: 'XU Gym',
  startsOn: '2026-11-03',
  endsOn: '2026-11-05',
  status: 'pre_event',
  head: maria,
  coHead: null,
  progress: {
    preDocs: 1,
    preDocsTotal: 3,
    postDocs: 0,
    postDocsTotal: 3,
    signaturesPre: 0,
    signaturesPost: 0,
  },
  description: 'Yearly games',
  executionNotes: 'Old plan',
  budgetGapNotes: 'No gap',
  createdBy: maria,
  createdAt: '2026-10-01T00:00:00.000Z',
  updatedAt: '2026-10-01T00:00:00.000Z',
  reserve: null,
  checklist: {
    pre: [
      { key: 'doc:project_proposal', label: 'Project proposal', done: true },
      { key: 'doc:budget_proposal', label: 'Budget proposal', done: false },
    ],
    post: [{ key: 'doc:evaluation', label: 'Evaluation', done: false }],
  },
  ledgerEntryIds: [],
  canEdit: true,
  canAudit: false,
};

function mockApi(role: Role, overrides: Partial<ProjectDetail> = {}) {
  let project: ProjectDetail = { ...detail, ...overrides };
  let logs: EditLog[] = [
    {
      id: 1,
      editorName: 'Maria Santos',
      note: 'HEADS · headId',
      changes: { headId: { from: null, to: 5 } },
      createdAt: '2026-10-02T00:00:00.000Z',
    },
  ];
  const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
    const url = String(input);
    if (url === '/api/auth/me') {
      return Response.json({ user: { id: 3, name: 'Sam', email: 's@xu.edu.ph', roles: [role] } });
    }
    if (url === '/api/users/options') return Response.json([maria]);
    if (url.startsWith('/api/projects/4/edit-logs')) {
      return Response.json({ items: logs, page: 1, pageSize: 25, total: logs.length });
    }
    if (init?.method === 'PATCH') {
      project = { ...project, ...(JSON.parse(String(init.body)) as Partial<ProjectDetail>) };
      logs = [
        {
          id: 2,
          editorName: 'Sam',
          note: 'NOTES · executionNotes',
          changes: { executionNotes: { from: 'Old plan', to: 'New plan' } },
          createdAt: '2026-10-03T00:00:00.000Z',
        },
        ...logs,
      ];
    }
    if (init?.method === 'POST') {
      return Response.json(
        { error: { code: 'CONFLICT', message: 'Cleared projects cannot be cancelled' } },
        { status: 409 },
      );
    }
    return Response.json(project);
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function renderAt(path: string) {
  render(
    <QueryClientProvider client={createQueryClient()}>
      <MemoryRouter initialEntries={[path]}>
        <AuthProvider>
          <Routes>
            <Route path="projects/:projectId/*" element={<ProjectPage />} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const sent = (fetchMock: ReturnType<typeof mockApi>, method: string) =>
  fetchMock.mock.calls.filter(([, init]) => init?.method === method);

test('the checklist shows done and missing items', async () => {
  mockApi('member');
  renderAt('/projects/4');
  expect(await screen.findByRole('heading', { name: 'Intramurals' })).toBeInTheDocument();
  const done = screen.getByText('Project proposal').closest('li')!;
  expect(within(done).getByText('done')).toBeInTheDocument();
  const missing = screen.getByText('Budget proposal').closest('li')!;
  expect(within(missing).getByText('missing')).toBeInTheDocument();
  expect(screen.getByRole('img', { name: '1 of 2 done, 0 waiting' })).toBeInTheDocument();
  expect(screen.getByText(/Post-event checklist/).closest('details')).not.toHaveAttribute('open');
});

test('a member sees no edit actions and read-only notes', async () => {
  mockApi('member', { canEdit: false, status: 'approved' });
  const user = userEvent.setup();
  renderAt('/projects/4');
  await screen.findByRole('heading', { name: 'Intramurals' });
  for (const name of ['Edit details', 'Assign heads', 'Cancel project', 'Start post-event']) {
    expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
  }
  await user.click(screen.getByRole('tab', { name: 'Notes & log' }));
  expect(screen.getByText('Old plan')).toBeInTheDocument();
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Save notes' })).not.toBeInTheDocument();
  expect(await screen.findByText('Head: (empty) → Maria Santos')).toBeInTheDocument();
});

test('saving notes patches only the changed field and refreshes the log', async () => {
  const fetchMock = mockApi('member');
  const user = userEvent.setup();
  renderAt('/projects/4/notes');
  const notes = await screen.findByLabelText('Execution notes');
  await screen.findByText('HEADS · headId');
  await user.clear(notes);
  await user.type(notes, 'New plan');
  await user.click(screen.getByRole('button', { name: 'Save notes' }));

  expect(await screen.findByText('NOTES · executionNotes')).toBeInTheDocument();
  expect(JSON.parse(String(sent(fetchMock, 'PATCH')[0][1]?.body))).toEqual({
    executionNotes: 'New plan',
  });
  await waitFor(() => expect(screen.getByRole('button', { name: 'Save notes' })).toBeDisabled());
});

test('cancel requires a reason and shows a conflict', async () => {
  const fetchMock = mockApi('officer');
  const user = userEvent.setup();
  renderAt('/projects/4');
  await user.click(await screen.findByRole('button', { name: 'Cancel project' }));
  const dialog = within(screen.getByRole('dialog'));
  await user.type(dialog.getByLabelText('Reason'), '   ');
  await user.click(dialog.getByRole('button', { name: 'Confirm cancellation' }));
  expect(dialog.getByText('Enter a reason')).toBeInTheDocument();
  expect(sent(fetchMock, 'POST')).toHaveLength(0);

  await user.type(dialog.getByLabelText('Reason'), 'Typhoon');
  await user.click(dialog.getByRole('button', { name: 'Confirm cancellation' }));
  expect(await dialog.findByText('Cleared projects cannot be cancelled')).toBeInTheDocument();
  expect(JSON.parse(String(sent(fetchMock, 'POST')[0][1]?.body))).toEqual({ reason: 'Typhoon' });
});

test('a cleared project cannot be cancelled', async () => {
  mockApi('officer', { status: 'cleared' });
  renderAt('/projects/4');
  await screen.findByRole('button', { name: 'Edit details' });
  expect(screen.queryByRole('button', { name: 'Cancel project' })).not.toBeInTheDocument();
});
