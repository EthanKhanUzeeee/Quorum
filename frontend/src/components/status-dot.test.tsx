import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { StatusDot } from './status-dot';

test.each([
  ['draft', 'Draft', 'off'],
  ['pre_event', 'Pre-event', 'active'],
  ['approved', 'Approved', 'done'],
  ['post_event', 'Post-event', 'active'],
  ['cleared', 'Cleared', 'done'],
  ['cancelled', 'Cancelled', 'off'],
  ['not_required', 'No audit needed', 'off'],
  ['pending', 'Pending audit', 'wait'],
  ['audited', 'Audited', 'done'],
  ['rejected', 'Rejected', 'wait'],
] as const)('maps %s to "%s" with the %s dot', (status, label, tone) => {
  render(<StatusDot status={status} />);
  expect(screen.getByText(label).querySelector('[data-tone]')).toHaveAttribute('data-tone', tone);
});
