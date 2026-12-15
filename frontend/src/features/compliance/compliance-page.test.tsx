import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, expect, test, vi } from 'vitest';
import { createQueryClient } from '../../lib/api';
import { AuthProvider } from '../../lib/auth';
import type { Role } from '../../lib/types';
import { CompliancePage } from '../../pages/compliance-page';
import type { ComplianceCard, ComplianceColumn } from './api';

afterEach(() => {
  vi.unstubAllGlobals();
});

const terms = [
  { id: 2, label: 'SY 2026-2027', startsOn: null, endsOn: null, isCurrent: true },
  { id: 1, label: 'SY 2025-2026', startsOn: null, endsOn: null, isCurrent: false },
];

function card(id: number, title: string, nextStep: string): ComplianceCard {
  return {
    id,
    title,
    term: terms[0],
    venue: 'XU Gym',
    startsOn: null,
    endsOn: null,
    status: 'pre_event',
    head: { id: 5, name: 'Maria Santos', email: 'maria@my.xu.edu.ph' },
    coHead: null,
    progress: {
      preDocs: 2,
      preDocsTotal: 3,
      postDocs: 0,
      postDocsTotal: 3,
      signaturesPre: 0,
      signaturesPost: 0,
    },
    segments: { done: 2, waiting: 5, total: 7 },
    nextStep,
  };
}

const columns: ComplianceColumn[] = [
  {
    key: 'pre_docs',
    label: 'Pre-event docs',
    // Names an audit too, but only the "To audit" column offers one.
    projects: [
      card(1, 'Tryouts', 'AUDIT · Budget proposal'),
      card(2, 'Clinic', 'UPLOAD · Project proposal'),
    ],
  },
  {
    key: 'to_audit',
    label: 'To audit',
    projects: [card(3, 'Intramurals', 'AUDIT · Budget proposal')],
  },
  { key: 'signatures', label: 'Signatures', projects: [] },
  { key: 'post_docs', label: 'Post-event', projects: [] },
  { key: 'cleared', label: 'Cleared', projects: [] },
];

function mockApi(role: Role) {
  const fetchMock = vi.fn<typeof fetch>(async (input) => {
    const url = String(input);
    if (url === '/api/auth/me') {
      return Response.json({ user: { id: 3, name: 'Sam', email: 's@xu.edu.ph', roles: [role] } });
    }
    if (url === '/api/terms') return Response.json(terms);
    if (url === '/api/projects/3') {
      const budget = { id: 9, docType: 'budget_proposal', version: 1, file: null };
      return Response.json({
        documents: { pre: { budget_proposal: budget }, post: {} },
        extractions: [],
      });
    }
    return Response.json({ columns });
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function renderPage() {
  render(
    <QueryClientProvider client={createQueryClient()}>
      <MemoryRouter>
        <AuthProvider>
          <CompliancePage />
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

test('renders the five columns in order with counts, bars and cards', async () => {
  mockApi('member');
  renderPage();
  await screen.findByRole('link', { name: /Intramurals/ });
  expect(
    screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent),
  ).toEqual(['Pre-event docs2', 'To audit1', 'Signatures0', 'Post-event0', 'Cleared0']);

  const preDocs = within(screen.getByRole('region', { name: 'Pre-event docs' }));
  expect(preDocs.getByRole('img', { name: '4 of 14 done, 10 waiting' })).toBeInTheDocument();
  const link = preDocs.getByRole('link', { name: /Tryouts/ });
  expect(link).toHaveAttribute('href', '/projects/1');
  expect(link).toHaveTextContent('Maria Santos');
  expect(link).toHaveTextContent('AUDIT · Budget proposal');
  expect(screen.getAllByText('Nothing here')).toHaveLength(3);
  expect(screen.queryByRole('button', { name: 'Audit' })).not.toBeInTheDocument();
});

test('the treasurer sees Audit only in To audit, and it opens the dialog', async () => {
  mockApi('treasurer');
  const user = userEvent.setup();
  renderPage();
  const audit = await screen.findByRole('button', { name: 'Audit' });
  expect(screen.getByRole('region', { name: 'To audit' })).toContainElement(audit);
  await user.click(audit);
  expect(screen.getByRole('dialog', { name: 'Audit budget proposal' })).toBeInTheDocument();
});

test('choosing another term refetches the board', async () => {
  const fetchMock = mockApi('member');
  const user = userEvent.setup();
  renderPage();
  const select = screen.getByLabelText('Term');
  await waitFor(() => expect(select).toHaveValue('2'));
  const requests = () =>
    fetchMock.mock.calls
      .map(([input]) => String(input))
      .filter((url) => url.startsWith('/api/compliance'));
  expect(requests()).toEqual(['/api/compliance']);

  await user.selectOptions(select, 'SY 2025-2026');
  await waitFor(() => expect(requests()).toEqual(['/api/compliance', '/api/compliance?termId=1']));
});
