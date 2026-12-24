import { useSectionSearchParams } from '../../lib/section';

export type StatusTab = 'all' | 'in_progress' | 'cleared' | 'cancelled';

export type ProjectFilterValues = {
  status: StatusTab;
  q: string;
  /** Empty string means the current term, "all" means every term. */
  termId: string;
  mine: boolean;
  page: number;
};

/** The URL is the only store for the filters, so a filtered list can be shared or reloaded. */
export function useProjectFilters() {
  const [params, replaceParams] = useSectionSearchParams();
  const status = params.get('status');
  const termId = params.get('termId') ?? '';
  const page = params.get('page') ?? '';

  // Hand-edited values the API would reject are ignored.
  const filters: ProjectFilterValues = {
    status:
      status === 'in_progress' || status === 'cleared' || status === 'cancelled' ? status : 'all',
    q: params.get('q') ?? '',
    termId: termId === 'all' || /^[1-9]\d*$/.test(termId) ? termId : '',
    mine: params.get('mine') === '1',
    page: /^[1-9]\d*$/.test(page) ? Number(page) : 1,
  };

  function setFilter(key: 'status' | 'q' | 'termId' | 'mine' | 'page', value: string) {
    const next = new URLSearchParams(params);
    if (value === '' || (key === 'status' && value === 'all') || (key === 'page' && value === '1'))
      next.delete(key);
    else next.set(key, value);
    // A new filter gives a new list, so page 3 of the old one means nothing.
    if (key !== 'page') next.delete('page');
    replaceParams(next);
  }

  return { filters, setFilter };
}
