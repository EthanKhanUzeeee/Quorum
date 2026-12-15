import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { afterEach, expect, test, vi } from 'vitest';
import { createQueryClient } from '../../lib/api';
import { AuthProvider } from '../../lib/auth';
import type { ProjectCard, Role } from '../../lib/types';
import { ProjectsPage } from '../../pages/projects-page';

afterEach(() => {
  vi.unstubAllGlobals();
});

const terms = [
  { id: 2, label: 'SY 2026-2027', startsOn: null, endsOn: null, isCurrent: true },
  { id: 1, label: 'SY 2025-2026', startsOn: null, endsOn: null, isCurrent: false },
];

const maria = { id: 5, name: 'Maria Santos', email: 'maria@my.xu.edu.ph' };
const jose = { id: 6, name: 'Jose Reyes', email: 'jose@my.xu.edu.ph' };

const project: ProjectCard = {
  id: 4,
  title: 'Intramurals',
  term: terms[0],
  venue: 'XU Gym',
  startsOn: '2026-11-03',
  endsOn: '2026-11-05',
  status: 'pre_event',
  head: maria,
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

function mockApi(role: Role, items: ProjectCard[] = [project]) {
  const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
    const url = String(input);
    if (url === '/api/auth/me') {
      return Response.json({ user: { id: 3, name: 'Sam', email: 's@xu.edu.ph', roles: [role] } });
    }
    if (url === '/api/terms') return Response.json(terms);
    if (url === '/api/users/options') return Response.json([maria, jose]);
    if (init?.method === 'POST') return Response.json({ id: 9 }, { status: 201 });
    return Response.json({ items, page: 1, pageSize: 24, total: items.length });
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

/** The query of the latest project list request. */
function lastListQuery(fetchMock: ReturnType<typeof mockApi>) {
  const urls = fetchMock.mock.calls.map(([input]) => String(input));
  const url = urls.filter((value) => value.startsWith('/api/projects?')).at(-1) ?? '';
  return Object.fromEntries(new URLSearchParams(url.split('?')[1]));
}

function CurrentUrl() {
  const { pathname, search } = useLocation();
  return <output data-testid="url">{pathname + search}</output>;
}

function renderAt(path: string) {
  render(
    <QueryClientProvider client={createQueryClient()}>
      <MemoryRouter initialEntries={[path]}>
        <AuthProvider>
          <Routes>
            <Route path="projects" element={<ProjectsPage />} />
            <Route path="projects/:projectId" element={<p>Project page</p>} />
          </Routes>
          <CurrentUrl />
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

test('cards link to the project and show head, dates and progress', async () => {
  mockApi('member');
  renderAt('/projects');
  const card = await screen.findByRole('link', { name: /Intramurals/ });
  expect(card).toHaveAttribute('href', '/projects/4');
  expect(card).toHaveTextContent('Maria Santos');
  expect(card).toHaveTextContent('Nov 3, 2026 – Nov 5, 2026');
  expect(card).toHaveTextContent('Pre 2/3');
  expect(card).toHaveTextContent('Post 0/3');
});

test('tab and filter changes go to the URL and the request', async () => {
  const fetchMock = mockApi('member');
  const user = userEvent.setup();
  renderAt('/projects?page=2');
  await screen.findByRole('link', { name: /Intramurals/ });
  expect(lastListQuery(fetchMock)).toEqual({ termId: '2', page: '2', pageSize: '24' });

  await user.click(screen.getByRole('tab', { name: 'In progress' }));
  expect(screen.getByTestId('url')).toHaveTextContent('/projects?status=in_progress');
  await waitFor(() =>
    expect(lastListQuery(fetchMock)).toEqual({
      status: 'draft,pre_event,approved,post_event',
      termId: '2',
      page: '1',
      pageSize: '24',
    }),
  );

  await user.selectOptions(screen.getByLabelText('Term'), 'All terms');
  await user.click(screen.getByRole('button', { name: 'Mine' }));
  await user.type(screen.getByRole('searchbox', { name: 'Search projects' }), 'gym');
  await waitFor(() =>
    expect(screen.getByTestId('url')).toHaveTextContent(
      '/projects?status=in_progress&termId=all&mine=1&q=gym',
    ),
  );
  await waitFor(() =>
    expect(lastListQuery(fetchMock)).toEqual({
      status: 'draft,pre_event,approved,post_event',
      q: 'gym',
      headId: '3',
      page: '1',
      pageSize: '24',
    }),
  );
});

test('a member has no New project button, even on an empty term', async () => {
  mockApi('member', []);
  renderAt('/projects');
  expect(await screen.findByText('No projects in this term')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'New project' })).not.toBeInTheDocument();
});

test('create validates, then posts and opens the new project', async () => {
  const fetchMock = mockApi('officer');
  const user = userEvent.setup();
  renderAt('/projects');
  await user.click(await screen.findByRole('button', { name: 'New project' }));
  const dialog = within(screen.getByRole('dialog'));
  const submit = dialog.getByRole('button', { name: 'Create project' });
  const posts = () => fetchMock.mock.calls.filter(([, init]) => init?.method === 'POST');

  await user.type(dialog.getByLabelText('Start date'), '2026-12-10');
  await user.type(dialog.getByLabelText('End date'), '2026-12-09');
  await user.click(submit);
  expect(dialog.getByText('Enter a title')).toBeInTheDocument();
  expect(dialog.getByText('End date must be on or after the start date')).toBeInTheDocument();
  expect(posts()).toHaveLength(0);

  await user.type(dialog.getByLabelText('Title'), 'Tryouts');
  await user.clear(dialog.getByLabelText('End date'));
  await user.type(dialog.getByLabelText('End date'), '2026-12-10');
  await user.type(dialog.getByRole('combobox', { name: 'Head' }), 'jos');
  expect(dialog.queryByRole('option', { name: /Maria/ })).not.toBeInTheDocument();
  await user.keyboard('{Enter}');
  expect(dialog.getByRole('combobox', { name: 'Head' })).toHaveValue('Jose Reyes');
  await user.click(submit);

  expect(await screen.findByText('Project page')).toBeInTheDocument();
  expect(screen.getByTestId('url')).toHaveTextContent('/projects/9');
  expect(JSON.parse(String(posts()[0][1]?.body))).toEqual({
    title: 'Tryouts',
    termId: 2,
    startsOn: '2026-12-10',
    endsOn: '2026-12-10',
    headId: 6,
  });
});
