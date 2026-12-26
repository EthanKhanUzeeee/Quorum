import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { expect, test } from 'vitest';
import type { User } from '../lib/types';
import { Sidebar } from './sidebar';

const user: User = {
  id: 1,
  email: 'sample@my.xu.edu.ph',
  name: 'Sam Sample',
  roles: ['member'],
  joinedTermId: null,
  active: true,
  lastLoginAt: null,
  canSwitchRole: false,
};

function renderDock() {
  render(
    <MemoryRouter>
      <Sidebar user={user} />
      <button type="button">Outside</button>
    </MemoryRouter>,
  );
}

const dock = () => screen.getByTestId('wheel-dock');
const rings = () => screen.getByTestId('wheel-rings');
const links = () =>
  within(screen.getByRole('navigation', { name: 'Menu wheel' })).getAllByRole('link');

function expectOpen(open: boolean) {
  expect(dock()).toHaveAttribute('data-open', String(open));
  // Closed, the rings sit 40px further out and the pills are pushed past the edge.
  expect(rings().classList.contains('translate-x-10')).toBe(!open);
  expect(screen.getByTestId('wheel-pills').classList.contains('translate-x-full')).toBe(!open);
}

test('hides at the edge until hovered, and hides again on leave', async () => {
  const pointer = userEvent.setup();
  renderDock();
  expectOpen(false);
  expect(dock()).toHaveClass('pointer-events-none');
  await pointer.hover(rings());
  expectOpen(true);
  await pointer.unhover(rings());
  expectOpen(false);
});

test('Tab reaches the hidden links and opens the wheel; leaving closes it', async () => {
  const keys = userEvent.setup();
  renderDock();
  await keys.tab();
  expect(links()[0]).toHaveFocus();
  expectOpen(true);
  for (let step = 1; step < links().length; step++) await keys.tab();
  expect(links().at(-1)).toHaveFocus();
  expectOpen(true);
  await keys.tab();
  expect(screen.getByRole('button', { name: 'Outside' })).toHaveFocus();
  expectOpen(false);
});

test('Escape closes it and takes focus out with it', async () => {
  const keys = userEvent.setup();
  renderDock();
  await keys.tab();
  await keys.keyboard('{Escape}');
  expectOpen(false);
  expect(document.body).toHaveFocus();

  await keys.hover(rings());
  expectOpen(true);
  await keys.keyboard('{Escape}');
  expectOpen(false);
});

test('a tap on the ring toggles it, and a tap elsewhere closes it', async () => {
  const finger = userEvent.setup();
  renderDock();
  const tap = (target: Element) => finger.pointer({ keys: '[TouchA]', target });
  await tap(rings());
  expectOpen(true);
  await tap(rings());
  expectOpen(false);
  await tap(rings());
  await tap(screen.getByRole('button', { name: 'Outside' }));
  expectOpen(false);
});

test('a mouse click on the ring does not close a hovered wheel', async () => {
  const mouse = userEvent.setup();
  renderDock();
  await mouse.click(rings());
  expectOpen(true);
});
