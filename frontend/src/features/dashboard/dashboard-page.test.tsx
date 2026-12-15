import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, expect, test, vi } from 'vitest';
import { createQueryClient } from '../../lib/api';
import { AuthProvider } from '../../lib/auth';
import type { ProjectCard, Role, Term } from '../../lib/types';
import { DashboardPage } from '../../pages/dashboard-page';
import type { DashboardData } from './api';

afterEach(() => {
  vi.unstubAllGlobals();
});

const term: Term = {
  id: 2,
  label: 'SY 2026-2027',
  startsOn: null,
  endsOn: null,
  isCurrent: true,
};

function project(id: number, title: string, headId: number): ProjectCard {
  return {
    id,
    title,
    term,
    venue: 'XU Gym',
    startsOn: `2027-01-0${id}`,
    endsOn: null,
    status: 'pre_event',
    head: { id: headId, name: 'Maria Santos', email: 'maria@my.xu.edu.ph' },
    coHead: null,
    progress: {
      preDocs: 2,
      preDocsTotal: 3,
      postDocs: 0,
      postDocsTotal: 3,
      signaturesPre: 0,
      signaturesPost: 0,
    },
  };
}

function dashboard(currentTerm: Term | null): DashboardData {
  return {
    summary: {
      balanceCentavos: 1234500,
      reservedCentavos: 200000,
      availableCentavos: 1034500,
      entryCount: 1,
      lastEntryAt: null,
    },
    currentTerm,
    projectsByStatus: {
      draft: 1,
      pre_event: 2,
      approved: 0,
      post_event: 0,
      cleared: 1,
      cancelled: 0,
    },
    toAuditCount: 3,
    missingSignatures: 4,
    recentEntries: [
      {
        id: 7,
        entryType: 'addition',
        amountCentavos: 50000,
        category: 'dues',
        description: 'Membership dues',
        occurredOn: '2026-12-01',
        project: null,
        lineCount: 0,
        hasReceipt: false,
        balanceBeforeCentavos: 1184500,
        balanceAfterCentavos: 1234500,
        reversesEntryId: null,
        reversedByEntryId: null,
        confirmedBy: { id: 1, name: 'Ana', email: 'ana@xu.edu.ph' },
        confirmedAt: '2026-12-01T00:00:00Z',
      },
    ],
    myProjects: [project(1, 'Tryouts', 3)],
    upcoming: [project(1, 'Tryouts', 3), project(2, 'Clinic', 9)],
  };
}

function renderPage(role: Role, data = dashboard(term)) {
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>(async (input) =>
      String(input) === '/api/auth/me'
        ? Response.json({ user: { id: 3, name: 'Sam', email: 's@xu.edu.ph', roles: [role] } })
        : Response.json(data),
    ),
  );
  render(
    <QueryClientProvider client={createQueryClient()}>
      <MemoryRouter>
        <AuthProvider>
          <DashboardPage />
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function usePhone() {
  vi.stubGlobal('matchMedia', (query: string) => ({
    // Reduced motion is on too, so the balance does not count up during the test.
    matches: true,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

test('an officer sees the audit and signature tiles and links into the ledger', async () => {
  renderPage('officer');
  expect(await screen.findByRole('link', { name: /To audit/ })).toHaveAttribute(
    'href',
    '/compliance',
  );
  expect(screen.getByText('Missing signatures')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /Membership dues/ })).toHaveAttribute(
    'href',
    '/ledger/7',
  );
  expect(screen.getByRole('img', { name: '1 of 4 done, 2 waiting' })).toBeInTheDocument();
});

test('a member does not see the To audit or Missing signatures tiles', async () => {
  renderPage('member');
  await screen.findByRole('region', { name: 'Balance' });
  expect(screen.queryByText('To audit')).not.toBeInTheDocument();
  expect(screen.queryByText('Missing signatures')).not.toBeInTheDocument();
});

test('the phone tabs switch the content', async () => {
  usePhone();
  renderPage('member');
  const user = userEvent.setup();

  const updates = within(await screen.findByRole('tabpanel', { name: 'Updates' }));
  expect(screen.getByRole('heading', { level: 1, name: 'Home' })).toBeInTheDocument();
  expect(updates.getAllByRole('link')).toHaveLength(2);
  expect(updates.getByRole('link', { name: /Tryouts/ })).toHaveAttribute('data-needs-action');
  expect(updates.getByRole('link', { name: /Clinic/ })).not.toHaveAttribute('data-needs-action');

  await user.click(screen.getByRole('tab', { name: 'Ledger' }));
  const ledger = within(screen.getByRole('tabpanel', { name: 'Ledger' }));
  expect(ledger.getByRole('region', { name: 'Balance' })).toBeInTheDocument();
  expect(ledger.getByRole('link', { name: /Membership dues/ })).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: /Clinic/ })).not.toBeInTheDocument();

  await user.click(screen.getByRole('tab', { name: 'Projects' }));
  const mine = within(screen.getByRole('tabpanel', { name: 'Projects' }));
  expect(mine.getByRole('link', { name: /Tryouts/ })).toBeInTheDocument();
  expect(mine.queryByRole('link', { name: /Clinic/ })).not.toBeInTheDocument();
});

test('with no current term an admin gets a link to create one', async () => {
  renderPage('admin', dashboard(null));
  expect(await screen.findByText('No current term')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Create term' })).toHaveAttribute('href', '/admin/terms');
});

test('with no current term a member gets no link', async () => {
  renderPage('member', dashboard(null));
  expect(await screen.findByText('No current term')).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Create term' })).not.toBeInTheDocument();
});
