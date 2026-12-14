import { describe, expect, test } from 'vitest';
import { formatPeso, signedPeso, splitPeso } from './money';

describe('formatPeso', () => {
  test.each([
    [0, '₱0.00'],
    [5, '₱0.05'],
    [123450, '₱1,234.50'],
    [100000000, '₱1,000,000.00'],
    [-5, '−₱0.05'],
    [-123450, '−₱1,234.50'],
  ])('formats %i', (centavos, expected) => {
    expect(formatPeso(centavos)).toBe(expected);
  });
});

test('splitPeso returns the parts', () => {
  expect(splitPeso(123450)).toEqual({ sign: '', whole: '1,234', cents: '50' });
  expect(splitPeso(-5)).toEqual({ sign: '−', whole: '0', cents: '05' });
});

test('signedPeso takes the sign from the entry type', () => {
  expect(signedPeso('addition', 123450)).toBe('+₱1,234.50');
  expect(signedPeso('deduction', 123450)).toBe('−₱1,234.50');
  expect(signedPeso('deduction', 0)).toBe('−₱0.00');
});
