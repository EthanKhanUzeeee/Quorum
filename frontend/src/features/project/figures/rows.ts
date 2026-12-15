// Grouping and validation for extraction rows. Money stays integer centavos throughout.
import type { ExtractionRow, LedgerCategory } from '../../../lib/types';
import { splitPeso, type EntryType } from '../../../lib/money';
import {
  categoryChoices,
  lineCentavos,
  parseHundredths,
  type FieldErrors,
} from '../../ledger/entry-form';

export type RowType = ExtractionRow['type'];

export const rowGroups: { type: RowType; label: string; typeLabel: string }[] = [
  { type: 'funding', label: 'Funding', typeLabel: 'Funding' },
  { type: 'expense', label: 'Expenses', typeLabel: 'Expense' },
  { type: 'returned', label: 'Returned', typeLabel: 'Returned' },
];

export type RowDraft = {
  key: number;
  type: RowType;
  particular: string;
  category: LedgerCategory | '';
  quantity: string;
  unitPrice: string;
};

// Funding has no obvious category, so the person has to pick one.
const defaultCategory: Record<RowType, LedgerCategory | ''> = {
  funding: '',
  expense: 'project_expense',
  returned: 'returned_cash',
};

const sum = (amounts: number[]) => amounts.reduce((total, amount) => total + amount, 0);

/** Only the groups that have rows, in the order the ledger posts them. */
export function groupRows(rows: ExtractionRow[]) {
  return rowGroups
    .map((group) => {
      const list = rows.filter((row) => row.type === group.type);
      return { ...group, rows: list, totalCentavos: sum(list.map((row) => row.amountCentavos)) };
    })
    .filter((group) => group.rows.length > 0);
}

export function emptyRow(key: number): RowDraft {
  return {
    key,
    type: 'expense',
    particular: '',
    category: defaultCategory.expense,
    quantity: '1',
    unitPrice: '',
  };
}

export function toDraft(row: ExtractionRow, key: number): RowDraft {
  const { whole, cents } = splitPeso(row.unitPriceCentavos);
  return {
    key,
    type: row.type,
    particular: row.particular,
    category: row.category,
    quantity: row.quantity,
    unitPrice: `${whole}.${cents}`,
  };
}

/** A category the person picked is kept; a default one follows the type. */
export function changeType(draft: RowDraft, type: RowType): RowDraft {
  const untouched = draft.category === defaultCategory[draft.type];
  return { ...draft, type, category: untouched ? defaultCategory[type] : draft.category };
}

export function categoryOptions(current: RowDraft['category']) {
  const options = categoryChoices(false);
  // A parsed row may carry a category that is not offered for new rows; it must not change unseen.
  if (current && !options.some((option) => option.value === current)) {
    options.push(...categoryChoices(true).filter((option) => option.value === current));
  }
  return options;
}

export function draftTotals(drafts: RowDraft[]) {
  return rowGroups.map((group) => ({
    ...group,
    totalCentavos: sum(
      drafts
        .filter((draft) => draft.type === group.type)
        .map((draft) => lineCentavos(draft.quantity, draft.unitPrice) ?? 0),
    ),
  }));
}

export function validateRows(
  drafts: RowDraft[],
): { rows: ExtractionRow[]; errors: null } | { rows: null; errors: FieldErrors } {
  const errors: FieldErrors = {};
  const rows: ExtractionRow[] = [];

  drafts.forEach((draft, index) => {
    const particular = draft.particular.trim();
    const quantity = parseHundredths(draft.quantity);
    const price = parseHundredths(draft.unitPrice);
    const amount = lineCentavos(draft.quantity, draft.unitPrice);
    if (!particular) errors[`rows.${index}.particular`] = 'Required';
    if (!draft.category) errors[`rows.${index}.category`] = 'Choose a category';
    // lineCentavos with a price of 1 peso is null exactly when the quantity is not usable.
    const badQuantity = quantity === null || lineCentavos(draft.quantity, '1') === null;
    if (badQuantity) errors[`rows.${index}.quantity`] = 'Above 0, up to 2 decimals';
    if (price === null) errors[`rows.${index}.unitPrice`] = 'Pesos, up to 2 decimals';
    else if (!badQuantity && amount === null) {
      errors[`rows.${index}.unitPrice`] = 'Amount is too large';
    }
    if (draft.category && price !== null && amount !== null) {
      rows.push({
        type: draft.type,
        particular,
        category: draft.category,
        quantity: draft.quantity.trim().replaceAll(',', ''),
        unitPriceCentavos: price,
        amountCentavos: amount,
      });
    }
  });

  if (drafts.length === 0) errors.rows = 'Add at least one row';
  if (Object.keys(errors).length > 0) return { rows: null, errors };
  return { rows, errors: null };
}

export type PostedEntry = { label: string; entryType: EntryType; centavos: number };

const postings: Record<RowType, { label: string; entryType: EntryType }> = {
  funding: { label: 'Funds received', entryType: 'addition' },
  expense: { label: 'Expenses', entryType: 'deduction' },
  returned: { label: 'Returned cash', entryType: 'addition' },
};

/** What confirming a liquidation posts: one entry per group that has rows. */
export function postedEntries(rows: ExtractionRow[]): PostedEntry[] {
  return groupRows(rows).map((group) => ({
    ...postings[group.type],
    centavos: group.totalCentavos,
  }));
}
