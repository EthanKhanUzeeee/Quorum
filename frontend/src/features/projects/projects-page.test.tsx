import { QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router';
import { afterEach, expect, test, vi } from 'vitest';
import { createQueryClient } from '../../lib/api';
import { AuthProvider } from '../../lib/auth';
import type { ProjectCard, Role } from '../../lib/types';
import { ProjectsPage } from '../../pages/projects-page';

const still = window.matchMedia;

afterEach(() => {
  vi.useRealTimers();
  window.matchMedia = still;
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
  const navigate = useNavigate();
  return (
    <>
      <output data-testid="url">{pathname + search}</output>
      <button type="button" onClick={() => void navigate(-1)}>
        Browser back
      </button>
    </>
  );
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

const folder = (name: RegExp) => screen.findByRole('link', { name });
const stage = () => screen.getByTestId('folder-stage');

test('folders are drawn from the data, with only the front one tabbable', async () => {
  mockApi('member', [project, second]);
  renderAt('/projects');
  const front = await folder(/^Open Intramurals$/);
  expect(front).toHaveAccessibleDescription('Pre-event');
  expect(front).toHaveAttribute('href', '/projects/4');
  expect(front).toHaveTextContent('Maria Santos');
  expect(front).toHaveTextContent('Pre-event · XU Gym');
  expect(front).toHaveTextContent('Nov 3 – 5, 2026');
  expect(front).toHaveTextContent('2/6');
  expect(front).toHaveAttribute('tabindex', '0');
  expect(await folder(/^Open Acquaintance Party$/)).toHaveAttribute('tabindex', '-1');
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

/** The list mock, plus the detail of project 4 with its documents. */
function mockDetail(items?: ProjectCard[]) {
  const fetchMock = mockApi('member', items);
  const answer = fetchMock.getMockImplementation()!;
  fetchMock.mockImplementation(async (input, init) =>
    String(input) === '/api/projects/4' ? Response.json(detail) : answer(input, init),
  );
}

const url = () => screen.getByTestId('url').textContent;
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const top = (link: HTMLElement) =>
  Number(/, (-?[\d.]+)px\)/.exec(link.closest('li')!.style.transform)![1]);

/** The stack with motion on and its folders loaded; timers are fake from here on. */
async function renderMoving(items?: ProjectCard[], path = '/projects') {
  window.matchMedia = (query) => ({ ...still(query), matches: false });
  mockDetail(items);
  renderAt(path);
  const card = await folder(/Intramurals/);
  vi.useFakeTimers();
  return card;
}

test('clicking the front folder plays the sequence, then opens its project', async () => {
  const card = await renderMoving();
  fireEvent.click(card);
  expect(screen.getByText('Opening Intramurals')).toBeInTheDocument();
  expect(card).toHaveClass('folder-cover-open');
  expect(card.closest('li')!.style.transform).toContain('scale(1.04)');
  expect(screen.getByTestId('folder-back')).toBeInTheDocument();

  await wait(1199);
  expect(url()).toBe('/projects');
  const papers = within(screen.getByRole('list', { name: 'Documents of Intramurals' }));
  expect(papers.getAllByRole('listitem')).toHaveLength(6);
  expect(papers.getByText('Project Proposal').closest('li')).toHaveTextContent('Approved');
  expect(papers.getByText('Budget Proposal').closest('li')).toHaveTextContent('Missing');
  expect(papers.getAllByRole('listitem').map((sheet) => parseInt(sheet.style.top))).toEqual([
    0, 22, 44, 66, 88, 110,
  ]);

  await wait(1);
  expect(url()).toBe('/projects/4');
  expect(screen.getByText('Project page')).toBeInTheDocument();
});

test('the other folders pile up under the pulled out one, and the stage keeps its height', async () => {
  const card = await renderMoving([project, second, { ...second, id: 8, title: 'Fun Run' }]);
  const height = stage().style.height;
  const resting = top(card);
  fireEvent.click(card);
  expect(top(card)).toBeLessThan(resting);
  for (const name of [/Acquaintance/, /Fun Run/]) {
    const piled = screen.getByRole('link', { name });
    expect(piled.closest('li')!.style.transform).toContain('rotateX(-62deg)');
    expect(top(piled)).toBeGreaterThan(top(card));
  }
  expect(stage().style.height).toBe(height);
});

test.each(['Escape', 'a click'])('%s during the sequence puts the folder back', async (how) => {
  const card = await renderMoving();
  const resting = top(card);
  fireEvent.click(card);
  await wait(700);
  if (how === 'Escape') fireEvent.keyDown(card, { key: 'Escape' });
  else fireEvent.click(card);

  expect(card).not.toHaveClass('folder-cover-open');
  expect(top(card)).toBe(resting);
  expect(screen.queryByRole('list', { name: /Documents of/ })).not.toBeInTheDocument();
  await wait(2000);
  expect(url()).toBe('/projects');
  expect(screen.queryByTestId('folder-back')).not.toBeInTheDocument();
});

test('a folder behind rolls to the front first, then opens', async () => {
  window.matchMedia = (query) => ({ ...still(query), matches: true });
  mockApi('member', [project, second]);
  const user = userEvent.setup();
  renderAt('/projects');
  const next = await folder(/Acquaintance/);
  await user.click(next);
  expect(next).toHaveAttribute('tabindex', '0');
  expect(url()).toBe('/projects');
  await user.click(next);
  expect(url()).toBe('/projects/7');
});

test('with reduced motion, Enter opens the project at once', async () => {
  mockApi('member');
  const user = userEvent.setup();
  renderAt('/projects');
  const card = await folder(/Intramurals/);
  act(() => card.focus());
  await user.keyboard('{Enter}');
  expect(url()).toBe('/projects/4');
});

test('Back returns to the same folder at the front, closed, with the filters', async () => {
  mockApi('member', [project, second]);
  const user = userEvent.setup();
  renderAt('/projects?mine=1');
  await folder(/Intramurals/);
  fireEvent.wheel(stage(), { deltaY: -100 });
  await user.click(await folder(/Acquaintance/));
  expect(url()).toBe('/projects/7');

  await user.click(screen.getByRole('button', { name: 'Browser back' }));
  expect(url()).toBe('/projects?mine=1');
  const card = await folder(/Acquaintance/);
  expect(card).toHaveAttribute('tabindex', '0');
  expect(card).not.toHaveClass('folder-cover-open');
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
  await folder(/Intramurals/);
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
