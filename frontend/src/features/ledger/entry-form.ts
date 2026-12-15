// Turns what the Treasurer types into the integer centavos the API takes, without floats.
import type { LedgerCategory } from '../../lib/types';
import { categoryLabels } from './format';

export type LineDraft = { key: number; particular: string; quantity: string; unitPrice: string };

export type EntryDraft = {
  entryType: 'addition' | 'deduction';
  category: LedgerCategory | '';
  description: string;
  occurredOn: string;
  projectId: string;
  mode: 'single' | 'lines';
  amount: string;
  lines: LineDraft[];
};

export type NewEntry = {
  entryType: 'addition' | 'deduction';
  category: LedgerCategory;
  description: string;
  occurredOn: string;
  projectId?: number;
  receiptFileId?: string;
  amountCentavos?: number;
  lines?: { particular: string; quantity: string; unitPriceCentavos: number }[];
};

/** Keyed like the server's `fields`, e.g. "lines.0.quantity", so both show in the same places. */
export type FieldErrors = Record<string, string>;

// Same ceiling as the backend: numeric(10,2).
const MAX_QUANTITY_HUNDREDTHS = 9_999_999_999;

/** "1,234.5" → 123450. Also used for quantities, as hundredths. Null when it is not a number. */
export function parseHundredths(text: string): number | null {
  const match = /^(\d+|\d{1,3}(?:,\d{3})+)(?:\.(\d{1,2}))?$/.exec(text.trim());
  if (!match) return null;
  const value = Number(match[1].replaceAll(',', '') + (match[2] ?? '').padEnd(2, '0'));
  return Number.isSafeInteger(value) ? value : null;
}

function parseQuantity(text: string): number | null {
  const value = parseHundredths(text);
  return value !== null && value > 0 && value <= MAX_QUANTITY_HUNDREDTHS ? value : null;
}

/** Quantity × unit price, rounded half up like the server does. Null until both are valid. */
export function lineCentavos(quantity: string, unitPrice: string): number | null {
  const hundredths = parseQuantity(quantity);
  const price = parseHundredths(unitPrice);
  if (hundredths === null || price === null) return null;
  const amount = Number((BigInt(hundredths) * BigInt(price) + 50n) / 100n);
  return Number.isSafeInteger(amount) ? amount : null;
}

export function linesTotal(lines: LineDraft[]): number {
  return lines.reduce((sum, line) => sum + (lineCentavos(line.quantity, line.unitPrice) ?? 0), 0);
}

export function validateEntry(
  draft: EntryDraft,
): { entry: NewEntry; errors: null } | { entry: null; errors: FieldErrors } {
  const errors: FieldErrors = {};
  const description = draft.description.trim();
  if (!draft.category) errors.category = 'Choose a category';
  if (!description) errors.description = 'Required';
  if (!draft.occurredOn) errors.occurredOn = 'Enter a date';

  const lines: NonNullable<NewEntry['lines']> = [];
  let amountCentavos: number | undefined;
  if (draft.mode === 'single') {
    const amount = parseHundredths(draft.amount);
    if (amount === null || amount <= 0) {
      errors.amountCentavos = 'Enter an amount above 0, with up to 2 decimals';
    } else amountCentavos = amount;
  } else {
    draft.lines.forEach((line, index) => {
      const particular = line.particular.trim();
      const price = parseHundredths(line.unitPrice);
      if (!particular) errors[`lines.${index}.particular`] = 'Required';
      if (parseQuantity(line.quantity) === null) {
        errors[`lines.${index}.quantity`] = 'Above 0, up to 2 decimals';
      }
      if (price === null) errors[`lines.${index}.unitPriceCentavos`] = 'Pesos, up to 2 decimals';
      else if (parseQuantity(line.quantity) !== null) {
        if (lineCentavos(line.quantity, line.unitPrice) === null) {
          errors[`lines.${index}.unitPriceCentavos`] = 'Amount is too large';
        }
      }
      lines.push({
        particular,
        quantity: line.quantity.trim().replaceAll(',', ''),
        unitPriceCentavos: price ?? 0,
      });
    });
    const total = linesTotal(draft.lines);
    if (draft.lines.length === 0) errors.lines = 'Add at least one line';
    else if (total <= 0 || !Number.isSafeInteger(total)) {
      errors.amountCentavos = 'The lines total must be above 0';
    }
  }

  if (Object.keys(errors).length > 0 || !draft.category) return { entry: null, errors };
  return {
    errors: null,
    entry: {
      entryType: draft.entryType,
      category: draft.category,
      description,
      occurredOn: draft.occurredOn,
      ...(draft.projectId && { projectId: Number(draft.projectId) }),
      // With lines the server adds them up itself, so no total is sent that could disagree.
      ...(draft.mode === 'single' ? { amountCentavos } : { lines }),
    },
  };
}

/** Reversals are only made by the reverse action; an opening balance only starts an empty ledger. */
export function categoryChoices(ledgerIsEmpty: boolean): { value: string; label: string }[] {
  return [
    { value: '', label: 'Choose a category' },
    ...Object.entries(categoryLabels)
      .filter(([value]) => value !== 'reversal' && (ledgerIsEmpty || value !== 'opening_balance'))
      .map(([value, label]) => ({ value, label })),
  ];
}
