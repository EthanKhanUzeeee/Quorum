import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expect, test } from 'vitest';
import { Drawer } from './drawer';

function Harness() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open
      </button>
      <Drawer open={open} onClose={() => setOpen(false)} title="Entry">
        <button type="button">Inside</button>
      </Drawer>
    </>
  );
}

test('Esc closes the drawer and returns focus to the opener', async () => {
  const user = userEvent.setup();
  render(<Harness />);
  const opener = screen.getByRole('button', { name: 'Open' });
  await user.click(opener);
  expect(screen.getByRole('dialog', { name: 'Entry' })).toHaveFocus();
  await user.keyboard('{Escape}');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(opener).toHaveFocus();
});

test('keeps Tab inside the drawer and closes on the backdrop', async () => {
  const user = userEvent.setup();
  render(<Harness />);
  await user.click(screen.getByRole('button', { name: 'Open' }));
  const close = screen.getByRole('button', { name: 'Close' });
  const inside = screen.getByRole('button', { name: 'Inside' });
  await user.tab();
  expect(close).toHaveFocus();
  await user.tab();
  await user.tab();
  expect(close).toHaveFocus();
  await user.tab({ shift: true });
  expect(inside).toHaveFocus();
  await user.click(screen.getByTestId('drawer-backdrop'));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});
