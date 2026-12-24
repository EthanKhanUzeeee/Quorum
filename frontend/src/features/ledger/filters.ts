import { useSectionSearchParams } from '../../lib/section';
import type { LedgerCategory } from '../../lib/types';
import { categoryLabels } from './format';

export type TypeFilter = 'all' | 'addition' | 'deduction';

export type LedgerFilterValues = {
  q: string;
  type: TypeFilter;
  /** Empty string means every category. */
  category: LedgerCategory | '';
  /** Empty string means every term. */
  termId: string;
};

/** The URL is the only store for the filters, so a filtered ledger can be shared or reloaded. */
export function useLedgerFilters() {
  const [params, replaceParams] = useSectionSearchParams();
  const type = params.get('type');
  const category = params.get('category') ?? '';
  const termId = params.get('termId') ?? '';

  // Hand-edited values the API would reject are ignored.
  const filters: LedgerFilterValues = {
    q: params.get('q') ?? '',
    type: type === 'addition' || type === 'deduction' ? type : 'all',
    category: Object.hasOwn(categoryLabels, category) ? (category as LedgerCategory) : '',
    termId: /^\d+$/.test(termId) ? termId : '',
  };

  function setFilter(key: keyof LedgerFilterValues, value: string) {
    const next = new URLSearchParams(params);
    if (value === '' || (key === 'type' && value === 'all')) next.delete(key);
    else next.set(key, value);
    replaceParams(next);
  }

  return { filters, setFilter };
}
