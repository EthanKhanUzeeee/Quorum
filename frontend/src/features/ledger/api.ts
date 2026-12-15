import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import type { FileRef, LedgerEntry, LedgerLine, Term, UserRef } from '../../lib/types';
import type { LedgerFilterValues } from './filters';

const PAGE_SIZE = 25;

export type LedgerSummary = {
  balanceCentavos: number;
  reservedCentavos: number;
  availableCentavos: number;
  entryCount: number;
  lastEntryAt: string | null;
};

export type LedgerEntryDetail = LedgerEntry & {
  lines: LedgerLine[];
  receipt: FileRef | null;
  createdBy: UserRef;
  extractionId: number | null;
};

type Page<T> = { items: T[]; page: number; pageSize: number; total: number };

function entriesPath(filters: LedgerFilterValues, page: number): string {
  const params = new URLSearchParams();
  const q = filters.q.trim();
  if (q) params.set('q', q);
  if (filters.type !== 'all') params.set('type', filters.type);
  if (filters.category) params.set('category', filters.category);
  if (filters.termId) params.set('termId', filters.termId);
  params.set('page', String(page));
  params.set('pageSize', String(PAGE_SIZE));
  return `/ledger/entries?${params}`;
}

export function useLedgerSummary() {
  return useQuery({
    queryKey: ['ledger', 'summary'],
    queryFn: ({ signal }) => api.get<LedgerSummary>('/ledger/summary', { signal }),
  });
}

export function useLedgerEntries(filters: LedgerFilterValues) {
  return useInfiniteQuery({
    // Keyed by the request itself, so typing only spaces does not count as a new search.
    queryKey: ['ledger', 'entries', entriesPath(filters, 1)],
    queryFn: ({ pageParam, signal }) =>
      api.get<Page<LedgerEntry>>(entriesPath(filters, pageParam), { signal }),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.page * last.pageSize < last.total ? last.page + 1 : undefined,
  });
}

export function useLedgerEntry(id: number | null) {
  return useQuery({
    queryKey: ['ledger', 'entry', id],
    queryFn: ({ signal }) => api.get<LedgerEntryDetail>(`/ledger/entries/${id}`, { signal }),
    enabled: id !== null,
  });
}

export function useTerms() {
  return useQuery({
    queryKey: ['terms'],
    queryFn: ({ signal }) => api.get<Term[]>('/terms', { signal }),
  });
}
