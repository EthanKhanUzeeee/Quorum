// U+2212, so negatives line up with "+" in tabular columns.
const MINUS = '−';

export type EntryType = 'addition' | 'deduction';

export function splitPeso(centavos: number): { sign: '' | '−'; whole: string; cents: string } {
  const abs = Math.abs(centavos);
  const rest = abs % 100;
  const pesos = (abs - rest) / 100;
  return {
    sign: centavos < 0 ? MINUS : '',
    whole: String(pesos).replace(/\B(?=(\d{3})+(?!\d))/g, ','),
    cents: String(rest).padStart(2, '0'),
  };
}

export function formatPeso(centavos: number): string {
  const { sign, whole, cents } = splitPeso(centavos);
  return `${sign}₱${whole}.${cents}`;
}

/** The sign comes from the entry type because ledger amounts are stored as positive values. */
export function signedPeso(entryType: EntryType, centavos: number): string {
  const sign = entryType === 'addition' ? '+' : MINUS;
  return `${sign}${formatPeso(Math.abs(centavos))}`;
}
