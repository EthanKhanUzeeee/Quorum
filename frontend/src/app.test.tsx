import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { App } from './app';

test('renders the Quorum heading', () => {
  render(<App />);
  expect(screen.getByRole('heading', { name: 'Quorum' })).toBeInTheDocument();
});
