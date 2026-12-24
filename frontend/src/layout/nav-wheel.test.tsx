import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useRef } from 'react';
import { MemoryRouter, useLocation, useNavigate } from 'react-router';
import { expect, test } from 'vitest';
import { navItems } from './nav-items';
import { NavWheel } from './nav-wheel';

function Panel({ admin, open }: { admin: boolean; open: boolean }) {
  const panelRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  return (
    <div ref={panelRef} data-testid="panel">
      <NavWheel
        items={navItems.filter((item) => admin || !item.adminOnly)}
        panelRef={panelRef}
        open={open}
      />
      <button type="button" onClick={() => void navigate('/projects/7')}>
        Open a project
      </button>
      <output data-testid="path">{useLocation().pathname}</output>
    </div>
  );
}

function renderWheel(path = '/', { admin = false, open = true } = {}) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Panel admin={admin} open={open} />
    </MemoryRouter>,
  );
}

const nav = () => within(screen.getByRole('navigation', { name: 'Menu wheel' }));
const link = (name: string) => nav().getByRole('link', { name });
const offset = (name: string) => Number(link(name).dataset.offset);
const path = () => screen.getByTestId('path').textContent;
const scroll = (deltaY: number) => fireEvent.wheel(screen.getByTestId('panel'), { deltaY });

/** How many seats of one ring wear this color. */
const seats = (ring: number, color: string) =>
  document.querySelectorAll(`circle[data-ring="${ring}"].${color}`).length;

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
  renderWheel('/', { admin: true });
  expect(nav().getAllByRole('link')).toHaveLength(5);
  expect(link('Admin')).toBeInTheDocument();
});

test('copies fill the wheel without being tabbable', () => {
  renderWheel();
  const copies = screen
    .getByRole('navigation', { name: 'Menu wheel' })
    .querySelectorAll('a[aria-hidden="true"]');
  expect(copies).toHaveLength(3);
  for (const copy of copies) expect(copy).toHaveAttribute('tabindex', '-1');
});

test('the current item is told apart by size, weight and an ink bubble', () => {
  renderWheel('/ledger');
  const item = (name: string) => link(name).firstElementChild as HTMLElement;
  const bubble = (name: string) => item(name).querySelector('[data-part="bubble"]');
  expect(item('Ledger')).toHaveClass('scale-115', 'font-semibold', 'text-base');
  expect(bubble('Ledger')).toHaveClass('bg-ink', 'text-page');
  for (const name of ['Dashboard', 'Projects', 'Compliance']) {
    expect(item(name)).not.toHaveClass('scale-115');
    expect(item(name)).not.toHaveClass('font-semibold');
    expect(item(name)).toHaveClass('group-hover:scale-106', 'group-focus-visible:scale-106');
    expect(bubble(name)).toHaveClass('bg-surface');
  }
  scroll(100);
  expect(bubble('Projects')).toHaveClass('bg-ink');
  expect(bubble('Ledger')).toHaveClass('bg-surface');
});

test('every item at rest is solid', () => {
  renderWheel('/ledger');
  const links = [
    ...screen.getByRole('navigation', { name: 'Menu wheel' }).querySelectorAll('a'),
  ].filter((a) => Math.abs(Number(a.dataset.offset)) <= 2);
  expect(links.length).toBeGreaterThan(4);
  for (const a of links) expect(a.style.opacity).toBe('1');
});

test('scrolling the open wheel steps to the next or previous page', () => {
  renderWheel();
  // fireEvent returns false when the default (page scroll) was prevented.
  expect(scroll(100)).toBe(false);
  expect(path()).toBe('/ledger');
  expect(offset('Ledger')).toBe(0);
  scroll(-100);
  expect(path()).toBe('/');
  scroll(-100);
  expect(path()).toBe('/compliance');
  expect(offset('Compliance')).toBe(0);
});

test('the rings turn opposite ways and keep their colors, and the pointer stays put', () => {
  renderWheel();
  const check = () => {
    expect(seats(72, 'stroke-logo-orange')).toBe(6);
    expect(seats(72, 'stroke-logo-purple')).toBe(2);
    expect(seats(52, 'stroke-logo-orange')).toBe(3);
    expect(seats(52, 'stroke-logo-purple')).toBe(1);
  };
  check();
  expect(document.querySelector('circle[data-ring="72"]')?.parentElement).toHaveClass('wheel-turn');
  expect(document.querySelector('circle[data-ring="52"]')?.parentElement).toHaveClass(
    'wheel-turn-back',
  );
  const pointer = screen.getByTestId('wheel-pointer');
  expect(pointer).toHaveClass('fill-logo-handle');
  expect(pointer.closest('.wheel-turn, .wheel-turn-back')).toBeNull();
  scroll(100);
  check();
});

test('scrolling passes Admin by, and clicking it still works', async () => {
  const user = userEvent.setup();
  renderWheel('/compliance', { admin: true });
  scroll(100);
  expect(path()).toBe('/');
  expect(offset('Dashboard')).toBe(0);
  scroll(-100);
  expect(path()).toBe('/compliance');
  await user.click(link('Admin'));
  expect(path()).toBe('/admin');
  scroll(100);
  expect(path()).toBe('/');
});

test('a closed wheel leaves scrolling to the page', () => {
  renderWheel('/', { open: false });
  expect(scroll(100)).toBe(true);
  expect(path()).toBe('/');
});

test('small trackpad deltas add up to one step', () => {
  renderWheel();
  scroll(30);
  scroll(30);
  expect(offset('Dashboard')).toBe(0);
  scroll(30);
  expect(offset('Ledger')).toBe(0);
});

test('clicking a link or a copy navigates and turns the wheel there', async () => {
  const user = userEvent.setup();
  renderWheel();
  await user.click(link('Projects'));
  expect(path()).toBe('/projects');
  expect(offset('Projects')).toBe(0);
  const copy = screen
    .getByRole('navigation', { name: 'Menu wheel' })
    .querySelector('a[aria-hidden="true"][href="/ledger"]');
  await user.click(copy as HTMLElement);
  expect(path()).toBe('/ledger');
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
