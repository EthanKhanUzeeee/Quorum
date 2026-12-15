import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expect, test } from 'vitest';
import { PillTabs } from './pill-tabs';

function Harness() {
  const [value, setValue] = useState<'updates' | 'ledger' | 'projects'>('updates');
  return (
    <PillTabs
      label="Sections"
      value={value}
      onChange={setValue}
      tabs={[
        { id: 'updates', label: 'Updates' },
        { id: 'ledger', label: 'Ledger' },
        { id: 'projects', label: 'Projects' },
      ]}
    />
  );
}

test('arrow, Home and End keys move selection and focus', async () => {
  const user = userEvent.setup();
  render(<Harness />);
  const tab = (name: string) => screen.getByRole('tab', { name });
  const expectActive = (name: string) => {
    expect(tab(name)).toHaveAttribute('aria-selected', 'true');
    expect(tab(name)).toHaveFocus();
  };

  await user.tab();
  expectActive('Updates');
  await user.keyboard('{ArrowRight}');
  expectActive('Ledger');
  expect(tab('Updates')).toHaveAttribute('aria-selected', 'false');
  await user.keyboard('{ArrowLeft}{ArrowLeft}');
  expectActive('Projects');
  await user.keyboard('{Home}');
  expectActive('Updates');
  await user.keyboard('{End}');
  expectActive('Projects');
});
