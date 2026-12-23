import { render, screen, waitFor } from '@testing-library/react';
import { expect, test } from 'vitest';
import { MoneyHero } from './money-hero';

test('renders the whole pesos with dimmed cents', async () => {
  render(<MoneyHero centavos={123450} />);
  expect(screen.getByText('₱1,234.50')).toHaveClass('sr-only');
  expect(screen.getByTestId('money-cents')).toHaveClass('opacity-50');
  expect(screen.getByText('₱1,234.50').parentElement).toHaveClass('text-purple');
  await waitFor(() => {
    expect(screen.getByText('₱1,234')).toBeInTheDocument();
    expect(screen.getByTestId('money-cents')).toHaveTextContent('.50');
  });
});
