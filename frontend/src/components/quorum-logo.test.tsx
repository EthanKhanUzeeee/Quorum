import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { QuorumLogo } from './quorum-logo';

test('full logo shows the mark and real wordmark text', () => {
  const { container } = render(<QuorumLogo variant="full" />);
  expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  expect(screen.getByText('Quorum')).toHaveClass('font-wordmark');
  // 7 outer seats + 4 inner seats + the cream handle.
  expect(container.querySelectorAll('path[fill="#FF5300"]')).toHaveLength(8);
  expect(container.querySelectorAll('path[fill="#7C4DFF"]')).toHaveLength(3);
  expect(container.querySelectorAll('path[fill="#F4F0E8"]')).toHaveLength(1);
});

test('mark variant has no wordmark and honors size', () => {
  const { container } = render(<QuorumLogo variant="mark" size={96} />);
  expect(screen.queryByText('Quorum')).not.toBeInTheDocument();
  expect(container.querySelector('svg')).toHaveAttribute('width', '96');
});
