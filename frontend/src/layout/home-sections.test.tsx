import { QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation, useNavigationType } from 'react-router';
import { afterEach, expect, test, vi } from 'vitest';
import { AppRoutes } from '../app';
import { createQueryClient } from '../lib/api';
import { AuthProvider } from '../lib/auth';
import type { Role } from '../lib/types';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const terms = [
  { id: 2, label: 'SY 2026-2027', startsOn: null, endsOn: null, isCurrent: true },
  { id: 1, label: 'SY 2025-2026', startsOn: null, endsOn: null, isCurrent: false },
];

const who = { id: 5, name: 'Maria Santos', email: 'maria@my.xu.edu.ph' };

const entry = {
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
  confirmedBy: who,
  confirmedAt: '2026-12-01T00:00:00Z',
};

const summary = {
  balanceCentavos: 1234500,
  reservedCentavos: 0,
  availableCentavos: 1234500,
  entryCount: 1,
  lastEntryAt: null,
};

const card = {
  id: 4,
  title: 'Intramurals',
  term: terms[0],
  venue: 'XU Gym',
  startsOn: null,
  endsOn: null,
  status: 'cleared',
  head: who,
  coHead: null,
  progress: {
    preDocs: 3,
    preDocsTotal: 3,
    postDocs: 3,
    postDocsTotal: 3,
    signaturesPre: 0,
    signaturesPost: 0,
  },
};

function answer(url: string, role: Role): unknown {
  if (url === '/api/auth/me') return { user: { ...who, roles: [role] } };
  if (url === '/api/terms') return terms;
  if (url === '/api/ledger/summary') return summary;
  if (url === '/api/ledger/entries/7') {
    return { ...entry, lines: [], receipt: null, createdBy: who, extractionId: null };
  }
  if (url === '/api/dashboard') {
    return {
      summary,
      currentTerm: terms[0],
      projectsByStatus: {
        draft: 0,
        pre_event: 0,
        approved: 0,
        post_event: 0,
        cleared: 0,
        cancelled: 0,
      },
      toAuditCount: 0,
      missingSignatures: 0,
      recentEntries: [entry],
      myProjects: [],
      upcoming: [],
    };
  }
  if (url.startsWith('/api/compliance')) {
    const cleared = { ...card, segments: { done: 7, waiting: 0, total: 7 }, nextStep: 'CLEARED' };
    return { columns: [{ key: 'cleared', label: 'Cleared', projects: [cleared] }] };
  }
  if (url.startsWith('/api/projects?')) return { items: [card], page: 1, pageSize: 24, total: 1 };
  if (url.startsWith('/api/ledger/entries')) {
    return { items: [entry], page: 1, pageSize: 25, total: 1 };
  }
  return { items: [], page: 1, pageSize: 24, total: 0 };
}

function Address() {
  const { pathname, search } = useLocation();
  return (
    <>
      <output data-testid="url">{pathname + search}</output>
      <output data-testid="navigation">{useNavigationType()}</output>
    </>
  );
}

type Entry = string | { pathname: string; state: unknown };

/** The last of `history` is the address opened; the ones before it are behind Back. */
function renderAt(history: Entry | Entry[], role: Role = 'member') {
  const entries = [history].flat();
  const fetchMock = vi.fn<typeof fetch>(async (input) => {
    // The project page only has to render its way back, so its data never arrives.
    if (String(input) === '/api/projects/4') return new Promise<Response>(() => {});
    return Response.json(answer(String(input), role));
  });
  vi.stubGlobal('fetch', fetchMock);
  const scrolls = vi.spyOn(Element.prototype, 'scrollIntoView');
  const { unmount } = render(
    <QueryClientProvider client={createQueryClient()}>
      <MemoryRouter initialEntries={entries} initialIndex={entries.length - 1}>
        <AuthProvider>
          <AppRoutes />
          <Address />
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return {
    unmount,
    requests: (prefix: string) =>
      fetchMock.mock.calls.map(([input]) => String(input)).filter((url) => url.startsWith(prefix)),
    /** The section scrolled to last. */
    scrolledTo: () => (scrolls.mock.contexts.at(-1) as Element | undefined)?.id,
    scrolls: () => scrolls.mock.calls.length,
  };
}

const url = () => screen.getByTestId('url').textContent;
const section = (name: string) => within(screen.getByRole('region', { name }));
const menuLink = (name: string) =>
  within(screen.getByRole('navigation', { name: 'Menu wheel' })).getByRole('link', { name });

/** jsdom lays nothing out, so say where the sections are with `name` at the top. */
function place(name: string) {
  const ids = ['dashboard', 'ledger', 'projects', 'compliance'];
  const shown = ids.indexOf(name.toLowerCase());
  ids.forEach((id, index) => {
    const element = document.getElementById(`section-${id}`)!;
    const top = 64 + (index - shown) * 704;
    element.getBoundingClientRect = () => ({ top, height: 704 }) as DOMRect;
  });
}

/** Scrolls there as a reader would, with a key press. */
function scrollBy(name: string) {
  place(name);
  fireEvent.keyDown(window, { key: 'PageDown' });
  fireEvent.scroll(window);
}

const ready = () => screen.findByRole('region', { name: 'Compliance' });

test('a picked pill moves focus to its section; a wheel step does not', async () => {
  const user = userEvent.setup();
  renderAt('/');
  await ready();
  await user.click(menuLink('Ledger'));
  expect(document.activeElement).toBe(screen.getByRole('region', { name: 'Ledger' }));

  const dock = screen.getByTestId('wheel-dock');
  await user.hover(screen.getByTestId('wheel-rings'));
  fireEvent.wheel(dock, { deltaY: 100 });
  await waitFor(() => expect(url()).toBe('/projects'));
  expect(document.activeElement).toBe(screen.getByRole('region', { name: 'Ledger' }));
});

test('picking a pill with the keyboard lets the wheel close', async () => {
  const user = userEvent.setup();
  renderAt('/');
  await ready();
  const dock = screen.getByTestId('wheel-dock');
  const pill = within(dock).getByRole('link', { name: 'Projects' });
  act(() => pill.focus());
  expect(dock).toHaveAttribute('data-open', 'true');
  await user.keyboard('{Enter}');
  expect(url()).toBe('/projects');
  expect(document.activeElement).toBe(screen.getByRole('region', { name: 'Projects' }));
  expect(dock).toHaveAttribute('data-open', 'false');
});

test('picking Admin with the keyboard lets the wheel close too', async () => {
  const user = userEvent.setup();
  renderAt('/', 'admin');
  await ready();
  const dock = screen.getByTestId('wheel-dock');
  act(() => within(dock).getByRole('link', { name: 'Admin' }).focus());
  await user.keyboard('{Enter}');
  expect(url()).toBe('/admin/roster');
  expect(dock).toHaveAttribute('data-open', 'false');
});

test('a pill on a separate page moves focus to the section it opens', async () => {
  const user = userEvent.setup();
  renderAt('/admin/roster', 'admin');
  await screen.findByRole('heading', { level: 1, name: 'Admin' });
  await user.click(menuLink('Ledger'));
  await ready();
  expect(document.activeElement).toBe(screen.getByRole('region', { name: 'Ledger' }));
});

test('the logo leads to the dashboard section', async () => {
  const user = userEvent.setup();
  const { scrolledTo } = renderAt('/compliance');
  await ready();
  await user.click(screen.getByRole('link', { name: 'Quorum, go to Dashboard' }));
  expect(url()).toBe('/');
  expect(scrolledTo()).toBe('section-dashboard');
  expect(document.activeElement).toBe(screen.getByRole('region', { name: 'Dashboard' }));
});

test('headings sit under their section headings', async () => {
  renderAt('/');
  await ready();
  const heading = (region: string, level: number, name: string | RegExp) =>
    section(region).findByRole('heading', { level, name });
  expect(await heading('Dashboard', 3, 'Recent ledger')).toBeInTheDocument();
  expect(await heading('Projects', 3, 'Intramurals')).toBeInTheDocument();
  expect(await heading('Compliance', 3, /Cleared/)).toBeInTheDocument();
  expect(await heading('Compliance', 4, 'Intramurals')).toBeInTheDocument();
});

test('after a reload under an entry, Close still returns to the dashboard', async () => {
  const user = userEvent.setup();
  const { scrolledTo } = renderAt(['/', { pathname: '/ledger/7', state: { fromList: true } }]);
  await ready();
  expect(scrolledTo()).toBe('section-ledger');
  const drawer = within(await screen.findByRole('dialog', { name: 'Entry #7' }));
  place('Ledger');
  await user.click(drawer.getByRole('button', { name: 'Close' }));
  expect(url()).toBe('/');
  expect(scrolledTo()).toBe('section-dashboard');
});

test('a scrollbar drag during the hold is picked up when the hold ends', async () => {
  renderAt('/');
  await ready();
  // A scrollbar drag scrolls without any wheel, touch, pointer or key event.
  place('Projects');
  fireEvent.scroll(window);
  expect(url()).toBe('/');
  await waitFor(() => expect(url()).toBe('/projects'), { timeout: 4000 });
});

test('scrolling away after arriving ends the hold at once', async () => {
  renderAt('/');
  await ready();
  place('Dashboard');
  fireEvent.scroll(window);
  place('Projects');
  fireEvent.scroll(window);
  expect(url()).toBe('/projects');
});

test('the To audit link keeps the compliance filter', async () => {
  const user = userEvent.setup();
  renderAt('/', 'officer');
  await ready();
  await section('Compliance').findByRole('option', { name: 'SY 2025-2026' });
  await user.selectOptions(section('Compliance').getByLabelText('Term'), 'SY 2025-2026');
  const toAudit = await section('Dashboard').findByRole('link', { name: /To audit/ });
  expect(toAudit).toHaveAttribute('href', '/compliance?termId=1');
});

test('the way back from a project keeps the projects filter', async () => {
  const user = userEvent.setup();
  const { scrolledTo } = renderAt('/projects?status=cleared');
  await ready();
  await user.click(await section('Projects').findByRole('button', { name: /Intramurals/ }));
  await user.click(section('Projects').getByRole('link', { name: 'Open project' }));
  expect(url()).toBe('/projects/4');
  const back = within(screen.getByRole('main')).getByRole('link', { name: 'Projects' });
  expect(back).toHaveAttribute('href', '/projects?status=cleared');
  await user.click(back);
  await ready();
  expect(url()).toBe('/projects?status=cleared');
  expect(scrolledTo()).toBe('section-projects');
});

test('crossing to phone width waits for an open dialog to close', async () => {
  let phone = false;
  const listeners = new Set<() => void>();
  vi.stubGlobal('matchMedia', (query: string) => ({
    get matches() {
      return query.includes('max-width') ? phone : true;
    },
    media: query,
    addEventListener: (_: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
  }));
  const user = userEvent.setup();
  renderAt('/ledger', 'treasurer');
  await ready();
  await user.click(await screen.findByRole('button', { name: 'Add entry' }));
  const dialog = within(screen.getByRole('dialog', { name: 'Add entry' }));
  await user.type(dialog.getByLabelText('Description'), 'Banner');

  act(() => {
    phone = true;
    for (const listener of [...listeners]) listener();
  });
  expect(dialog.getByLabelText('Description')).toHaveValue('Banner');
  expect(screen.getByRole('region', { name: 'Compliance' })).toBeInTheDocument();

  await user.keyboard('{Escape}');
  await waitFor(() =>
    expect(screen.queryByRole('region', { name: 'Compliance' })).not.toBeInTheDocument(),
  );
  expect(screen.getByRole('heading', { level: 1, name: 'Ledger' })).toBeInTheDocument();
});

test('leaving the one page hands scroll restoration back to the browser', async () => {
  window.history.scrollRestoration = 'auto';
  const { unmount } = renderAt('/');
  await ready();
  expect(window.history.scrollRestoration).toBe('manual');
  unmount();
  expect(window.history.scrollRestoration).toBe('auto');
});

test('the four sections are one page with one h1 on a wide screen', async () => {
  renderAt('/ledger');
  await ready();
  for (const name of ['Dashboard', 'Ledger', 'Projects', 'Compliance']) {
    expect(section(name).getByRole('heading', { level: 2, name })).toBeInTheDocument();
  }
  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  expect(menuLink('Ledger')).toHaveAttribute('aria-current', 'page');
});

test('a phone shows only the page in the address', async () => {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: true,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
  const { requests } = renderAt('/projects');
  expect(await screen.findByRole('heading', { level: 1, name: 'Projects' })).toBeInTheDocument();
  expect(screen.queryByRole('region', { name: 'Ledger' })).not.toBeInTheDocument();
  expect(screen.queryByRole('region', { name: 'Compliance' })).not.toBeInTheDocument();
  expect(requests('/api/ledger')).toEqual([]);
});

test('opening an address scrolls to its section, and so does a pill', async () => {
  const user = userEvent.setup();
  const { scrolledTo } = renderAt('/compliance');
  await ready();
  expect(scrolledTo()).toBe('section-compliance');

  await user.click(menuLink('Ledger'));
  expect(url()).toBe('/ledger');
  expect(scrolledTo()).toBe('section-ledger');
});

test('scrolling by hand moves the address and the current pill, replacing history', async () => {
  const { scrolls } = renderAt('/');
  await ready();
  const before = scrolls();
  scrollBy('Projects');
  await waitFor(() => expect(url()).toBe('/projects'));
  expect(screen.getByTestId('navigation')).toHaveTextContent('REPLACE');
  expect(menuLink('Projects')).toHaveAttribute('aria-current', 'page');
  // Following must not pull the page about.
  expect(scrolls()).toBe(before);
});

test('each section keeps its own filters while the page is scrolled', async () => {
  const user = userEvent.setup();
  const { requests, scrolledTo, scrolls } = renderAt('/ledger?q=dues&termId=1');
  await ready();
  const search = () => section('Ledger').getByRole('searchbox', { name: 'Search entries' });
  await waitFor(() =>
    expect(requests('/api/ledger/entries?')).toContain(
      '/api/ledger/entries?q=dues&termId=1&page=1&pageSize=25',
    ),
  );
  // Neither `q` nor `termId` reaches the other sections.
  await waitFor(() =>
    expect(requests('/api/projects?')).toEqual(['/api/projects?termId=2&page=1&pageSize=24']),
  );
  expect(requests('/api/compliance')).toEqual(['/api/compliance']);

  // A section that is only partly in view keeps the address where it is.
  await user.selectOptions(section('Compliance').getByLabelText('Term'), 'SY 2025-2026');
  await waitFor(() => expect(requests('/api/compliance')).toContain('/api/compliance?termId=1'));
  expect(url()).toBe('/ledger?q=dues&termId=1');

  scrollBy('Projects');
  await waitFor(() => expect(url()).toBe('/projects'));
  expect(search()).toHaveValue('dues');
  const before = scrolls();
  await user.click(section('Projects').getByRole('tab', { name: 'In progress' }));
  expect(url()).toBe('/projects?status=in_progress');
  expect(scrolls()).toBe(before);
  expect(search()).toHaveValue('dues');

  scrollBy('Ledger');
  await waitFor(() => expect(url()).toBe('/ledger?q=dues&termId=1'));
  scrollBy('Compliance');
  await waitFor(() => expect(url()).toBe('/compliance?termId=1'));

  await user.click(menuLink('Projects'));
  expect(url()).toBe('/projects?status=in_progress');
  expect(scrolledTo()).toBe('section-projects');
});

test('an entry opened from the ledger list leaves the page where it is', async () => {
  const user = userEvent.setup();
  const { scrolls } = renderAt('/ledger?type=addition');
  await ready();
  const row = await section('Ledger').findByRole('link', { name: /Membership dues/ });
  const before = scrolls();
  await user.click(row);
  expect(url()).toBe('/ledger/7?type=addition');
  const drawer = within(await screen.findByRole('dialog', { name: 'Entry #7' }));
  scrollBy('Projects');
  expect(url()).toBe('/ledger/7?type=addition');
  await user.click(drawer.getByRole('button', { name: 'Close' }));
  expect(url()).toBe('/ledger?type=addition');
  expect(scrolls()).toBe(before);
});

test('an entry opened from the dashboard closes back onto the dashboard', async () => {
  const user = userEvent.setup();
  const { scrolls } = renderAt('/');
  await ready();
  const row = await section('Dashboard').findByRole('link', { name: /Membership dues/ });
  const before = scrolls();
  await user.click(row);
  expect(url()).toBe('/ledger/7');
  const drawer = within(await screen.findByRole('dialog', { name: 'Entry #7' }));
  await user.click(drawer.getByRole('button', { name: 'Close' }));
  expect(url()).toBe('/');
  expect(scrolls()).toBe(before);
});

test('scrolling over the open menu wheel goes to the next section', async () => {
  const user = userEvent.setup();
  const { scrolledTo } = renderAt('/');
  await ready();
  const dock = screen.getByTestId('wheel-dock');
  await user.hover(screen.getByTestId('wheel-rings'));
  fireEvent.wheel(dock, { deltaY: 100 });
  await waitFor(() => expect(url()).toBe('/ledger'));
  expect(scrolledTo()).toBe('section-ledger');
  fireEvent.wheel(dock, { deltaY: 100 });
  await waitFor(() => expect(url()).toBe('/projects'));
  expect(scrolledTo()).toBe('section-projects');
  fireEvent.wheel(dock, { deltaY: -100 });
  await waitFor(() => expect(url()).toBe('/ledger'));
  expect(scrolledTo()).toBe('section-ledger');
});

test('the menu wheel leads back from a page of its own', async () => {
  const user = userEvent.setup();
  const { scrolledTo } = renderAt('/admin/roster', 'admin');
  await screen.findByRole('heading', { level: 1, name: 'Admin' });
  expect(screen.queryByRole('region', { name: 'Ledger' })).not.toBeInTheDocument();
  await user.hover(screen.getByTestId('wheel-rings'));
  fireEvent.wheel(screen.getByTestId('wheel-dock'), { deltaY: -100 });
  await waitFor(() => expect(url()).toBe('/compliance'));
  await ready();
  expect(scrolledTo()).toBe('section-compliance');
});
