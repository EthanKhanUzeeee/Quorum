import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useRef } from 'react';
import { MemoryRouter, useLocation, useNavigate } from 'react-router';
import { expect, test } from 'vitest';
import { navItems } from './nav-items';
import { NavWheel } from './nav-wheel';

function Panel({ admin }: { admin: boolean }) {
  const panelRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  return (
    <div ref={panelRef} data-testid="panel">
      <NavWheel items={navItems.filter((item) => admin || !item.adminOnly)} panelRef={panelRef} />
      <button type="button" onClick={() => void navigate('/projects/7')}>
        Open a project
      </button>
      <output data-testid="path">{useLocation().pathname}</output>
    </div>
  );
}

function renderWheel(path = '/', admin = false) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Panel admin={admin} />
    </MemoryRouter>,
  );
}

const nav = () => within(screen.getByRole('navigation', { name: 'Main' }));
const link = (name: string) => nav().getByRole('link', { name });
const offset = (name: string) => Number(link(name).dataset.offset);

test('each page is one link, the current one marked', () => {
  renderWheel('/ledger');
  expect(
    nav()
      .getAllByRole('link')
      .map((a) => a.textContent),
  ).toEqual(['Dashboard', 'Ledger', 'Projects', 'Compliance']);
  expect(link('Ledger')).toHaveAttribute('aria-current', 'page');
  expect(link('Dashboard')).not.toHaveAttribute('aria-current');
  expect(offset('Ledger')).toBe(0);
});

test('admins get an Admin link too', () => {
  renderWheel('/', true);
  expect(nav().getAllByRole('link')).toHaveLength(5);
  expect(link('Admin')).toBeInTheDocument();
});

test('copies fill the wheel without being tabbable', () => {
  renderWheel();
  const copies = screen
    .getByRole('navigation', { name: 'Main' })
    .querySelectorAll('a[aria-hidden="true"]');
  expect(copies).toHaveLength(3);
  for (const copy of copies) expect(copy).toHaveAttribute('tabindex', '-1');
});

test('scrolling turns the wheel in that direction without navigating', () => {
  renderWheel();
  const panel = screen.getByTestId('panel');
  // fireEvent returns false when the default (page scroll) was prevented.
  expect(fireEvent.wheel(panel, { deltaY: 100 })).toBe(false);
  expect(offset('Ledger')).toBe(0);
  for (let step = 0; step < 4; step++) fireEvent.wheel(panel, { deltaY: 100 });
  expect(offset('Ledger')).toBe(0);
  fireEvent.wheel(panel, { deltaY: -100 });
  expect(offset('Dashboard')).toBe(0);
  expect(screen.getByTestId('path').textContent).toBe('/');
});

test('small trackpad deltas add up to one step', () => {
  renderWheel();
  const panel = screen.getByTestId('panel');
  fireEvent.wheel(panel, { deltaY: 30 });
  fireEvent.wheel(panel, { deltaY: 30 });
  expect(offset('Dashboard')).toBe(0);
  fireEvent.wheel(panel, { deltaY: 30 });
  expect(offset('Ledger')).toBe(0);
});

test('clicking a link or a copy navigates and turns the wheel there', async () => {
  const user = userEvent.setup();
  renderWheel();
  await user.click(link('Projects'));
  expect(screen.getByTestId('path').textContent).toBe('/projects');
  expect(offset('Projects')).toBe(0);
  const copy = screen
    .getByRole('navigation', { name: 'Main' })
    .querySelector('a[aria-hidden="true"][href="/ledger"]');
  await user.click(copy as HTMLElement);
  expect(screen.getByTestId('path').textContent).toBe('/ledger');
  expect(offset('Ledger')).toBe(0);
});

test('other route changes and keyboard focus turn the wheel too', async () => {
  const user = userEvent.setup();
  renderWheel();
  await user.click(screen.getByRole('button', { name: 'Open a project' }));
  expect(offset('Projects')).toBe(0);
  await user.tab({ shift: true });
  expect(link('Compliance')).toHaveFocus();
  expect(offset('Compliance')).toBe(0);
});
