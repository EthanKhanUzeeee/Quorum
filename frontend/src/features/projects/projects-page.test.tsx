import { QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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

const second: ProjectCard = { ...project, id: 7, title: 'Acquaintance Party', status: 'draft' };

const proposal = { auditStatus: 'audited' };

const detail = {
  ...project,
  documents: {
    pre: { project_proposal: proposal, budget_proposal: null, student_agreement: null },
    post: { liquidation_report: null, documentation_report: null, evaluation: null },
  },
};

const folder = (name: RegExp) => screen.findByRole('button', { name });
const stage = () => screen.getByTestId('folder-stage');

test('folders are drawn from the data, with only the front one tabbable', async () => {
  mockApi('member', [project, second]);
  renderAt('/projects');
  const front = await folder(/^Intramurals, Pre-event$/);
  expect(front).toHaveTextContent('Maria Santos');
  expect(front).toHaveTextContent('Pre-event · XU Gym');
  expect(front).toHaveTextContent('Nov 3 – 5, 2026');
  expect(front).toHaveTextContent('2/6');
  expect(front).toHaveAttribute('tabindex', '0');
  expect(front).toHaveAttribute('aria-expanded', 'false');
  expect(await folder(/^Acquaintance Party, Draft$/)).toHaveAttribute('tabindex', '-1');
});

test('the wheel is inverted, steps one folder, and is let go at the ends', async () => {
  mockApi('member', [project, second]);
  renderAt('/projects');
  const first = await folder(/Intramurals/);
  const next = await folder(/Acquaintance/);

  // fireEvent returns false when the page was stopped from scrolling.
  expect(fireEvent.wheel(stage(), { deltaY: 100 })).toBe(true);
  expect(first).toHaveAttribute('tabindex', '0');
  expect(fireEvent.wheel(stage(), { deltaY: -100 })).toBe(false);
  expect(next).toHaveAttribute('tabindex', '0');
  expect(fireEvent.wheel(stage(), { deltaY: -100 })).toBe(true);
  expect(fireEvent.wheel(stage(), { deltaY: 100 })).toBe(false);
  expect(first).toHaveAttribute('tabindex', '0');
});

test('small wheel moves add up to one step', async () => {
  mockApi('member', [project, second]);
  renderAt('/projects');
  const next = await folder(/Acquaintance/);
  fireEvent.wheel(stage(), { deltaY: -30 });
  expect(next).toHaveAttribute('tabindex', '-1');
  fireEvent.wheel(stage(), { deltaY: -30 });
  expect(next).toHaveAttribute('tabindex', '0');
});

test('arrow keys move through the folders and focus follows', async () => {
  mockApi('member', [project, second]);
  const user = userEvent.setup();
  renderAt('/projects');
  const first = await folder(/Intramurals/);
  act(() => first.focus());
  await user.keyboard('{ArrowUp}');
  expect(await folder(/Acquaintance/)).toHaveFocus();
  await user.keyboard('{ArrowDown}');
  expect(first).toHaveFocus();
});

test('a folder behind comes to the front first, then opens', async () => {
  mockApi('member', [project, second]);
  const user = userEvent.setup();
  renderAt('/projects');
  const next = await folder(/Acquaintance/);
  await user.click(next);
  expect(next).toHaveAttribute('tabindex', '0');
  expect(next).toHaveAttribute('aria-expanded', 'false');
  await user.click(next);
  expect(next).toHaveAttribute('aria-expanded', 'true');
});

/** The list mock, plus the detail of project 4 with its documents. */
function mockDetail(items?: ProjectCard[]) {
  const fetchMock = mockApi('member', items);
  const answer = fetchMock.getMockImplementation()!;
  fetchMock.mockImplementation(async (input, init) =>
    String(input) === '/api/projects/4' ? Response.json(detail) : answer(input, init),
  );
}

test('opening shows the documents, and Escape or Close shuts the folder', async () => {
  mockDetail();
  const user = userEvent.setup();
  renderAt('/projects');
  const card = await folder(/Intramurals/);

  act(() => card.focus());
  await user.keyboard('{Enter}');
  expect(card).toHaveAttribute('aria-expanded', 'true');
  expect(screen.getByText('Opened Intramurals')).toBeInTheDocument();
  const papers = within(await screen.findByRole('list', { name: 'Documents of Intramurals' }));
  expect(papers.getAllByRole('listitem')).toHaveLength(6);
  expect(papers.getByText('Project Proposal').closest('li')).toHaveTextContent('Approved');
  expect(papers.getByText('Budget Proposal').closest('li')).toHaveTextContent('Missing');
  expect(screen.getByRole('link', { name: 'Open project' })).toHaveAttribute('href', '/projects/4');

  await user.keyboard('{Escape}');
  expect(card).toHaveAttribute('aria-expanded', 'false');
  expect(screen.getByText('Closed Intramurals')).toBeInTheDocument();
  expect(screen.queryByRole('list', { name: /Documents of/ })).not.toBeInTheDocument();

  await user.click(card);
  await user.click(screen.getByRole('button', { name: 'Close folder' }));
  expect(card).toHaveAttribute('aria-expanded', 'false');
});

test('the papers are stacked, and the other folders pile up under the open one', async () => {
  const third = { ...second, id: 8, title: 'Fun Run' };
  mockDetail([project, second, third]);
  const user = userEvent.setup();
  renderAt('/projects');
  const card = await folder(/Intramurals/);
  const height = stage().style.height;

  await user.click(card);
  const papers = await screen.findByRole('list', { name: 'Documents of Intramurals' });
  const tops = within(papers)
    .getAllByRole('listitem')
    .map((sheet) => parseInt(sheet.style.top));
  expect(tops).toEqual([0, 22, 44, 66, 88, 110]);

  const top = (button: HTMLElement) =>
    Number(/, (-?[\d.]+)px\)/.exec(button.closest('li')!.style.transform)![1]);
  for (const name of [/Acquaintance/, /Fun Run/]) {
    const piled = await folder(name);
    expect(piled.closest('li')).toHaveStyle({ opacity: '1' });
    expect(piled.closest('li')!.style.transform).toContain('rotateX(-62deg)');
    expect(top(piled)).toBeGreaterThan(top(card));
  }

  // The stage never changes height, so the page does not jump.
  expect(stage().style.height).toBe(height);
  await user.click(screen.getByRole('button', { name: 'Close folder' }));
  expect(stage().style.height).toBe(height);
});

test('with motion, the papers slide back in before they go', async () => {
  const still = window.matchMedia;
  window.matchMedia = (query) => ({ ...still(query), matches: false });
  try {
    mockDetail();
    const user = userEvent.setup();
    renderAt('/projects');
    const card = await folder(/Intramurals/);
    await user.click(card);
    const papers = await screen.findByRole('list', { name: 'Documents of Intramurals' });

    await user.click(screen.getByRole('button', { name: 'Close folder' }));
    expect(card).toHaveAttribute('aria-expanded', 'false');
    expect(within(papers).getAllByRole('listitem')[0]).toHaveClass('folder-paper-out');
    await waitFor(() => expect(papers).not.toBeInTheDocument());
  } finally {
    window.matchMedia = still;
  }
});

test('with reduced motion a step happens at once, without animation frames', async () => {
  mockApi('member', [project, second]);
  renderAt('/projects');
  const next = await folder(/Acquaintance/);
  const frames = vi.spyOn(window, 'requestAnimationFrame');
  fireEvent.wheel(stage(), { deltaY: -100 });
  expect(next.closest('li')!.style.transform).toContain('rotateX(0deg) scale(1)');
  expect(frames).not.toHaveBeenCalled();
  frames.mockRestore();
});

test('tab and filter changes go to the URL and the request', async () => {
  const fetchMock = mockApi('member');
  const user = userEvent.setup();
  renderAt('/projects?page=2');
  await screen.findByRole('button', { name: /Intramurals/ });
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
