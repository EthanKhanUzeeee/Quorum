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

/** The segments of one ring that wear this color. */
function segments(ring: number, color: string) {
  return [...document.querySelectorAll(`circle[data-ring="${ring}"].${color}`)].map((circle) =>
    Number(circle.getAttribute('data-segment')),
  );
}

/** The odd block of both rings: one orange among purple outside, one purple among orange inside. */
function oddBlock() {
  const outer = segments(72, 'stroke-blue');
  expect(outer).toHaveLength(1);
  expect(segments(72, 'stroke-wheel-purple')).toHaveLength(11);
  expect(segments(52, 'stroke-wheel-purple')).toEqual(outer);
  expect(segments(52, 'stroke-blue')).toHaveLength(11);
  return outer[0];
}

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

test('the current pill is orange and every other pill is purple', () => {
  renderWheel('/ledger');
  const pill = (name: string) => link(name).firstElementChild;
  expect(pill('Ledger')).toHaveClass('bg-blue', 'text-on-accent');
  for (const name of ['Dashboard', 'Projects', 'Compliance']) {
    expect(pill(name)).toHaveClass('bg-wheel-purple', 'text-white');
    expect(pill(name)).not.toHaveClass('bg-blue');
  }
  scroll(100);
  expect(pill('Projects')).toHaveClass('bg-blue');
  expect(pill('Ledger')).toHaveClass('bg-wheel-purple');
});

test('every pill at rest is solid, and the current one is bold as well as orange', () => {
  renderWheel('/ledger');
  const pills = [
    ...screen.getByRole('navigation', { name: 'Menu wheel' }).querySelectorAll('a'),
  ].filter((a) => Math.abs(Number(a.dataset.offset)) <= 2);
  expect(pills.length).toBeGreaterThan(4);
  for (const pill of pills) expect(pill.style.opacity).toBe('1');
  expect(link('Ledger').firstElementChild).toHaveClass('font-semibold');
  expect(link('Projects').firstElementChild).not.toHaveClass('font-semibold');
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

test('the odd block moves one visible step the way the pills travel, and cycles', () => {
  renderWheel();
  // Segments 3 to 8 are the left half of the ring, the half on screen.
  const seen = [oddBlock()];
  for (let step = 0; step < 7; step++) {
    scroll(100);
    seen.push(oddBlock());
  }
  expect(seen).toEqual([6, 7, 8, 3, 4, 5, 6, 7]);
  scroll(-100);
  expect(oddBlock()).toBe(6);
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
