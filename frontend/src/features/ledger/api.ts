import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { api } from '../../lib/api';
import type { FileRef, LedgerEntry, LedgerLine, ProjectCard, Term, UserRef } from '../../lib/types';
import type { NewEntry } from './entry-form';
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

export function useProjectOptions(termId: number | undefined, q: string) {
  const params = new URLSearchParams({ termId: String(termId), pageSize: '100' });
  if (q.trim()) params.set('q', q.trim());
  return useQuery({
    queryKey: ['ledger', 'project-options', params.toString()],
    queryFn: ({ signal }) => api.get<Page<ProjectCard>>(`/projects?${params}`, { signal }),
    enabled: termId !== undefined,
    placeholderData: keepPreviousData,
  });
}

// Refreshed on failure too: a lost answer or a 409 means the ledger may already have changed.
function useRefreshLedger() {
  const queryClient = useQueryClient();
  return () => {
    // The dashboard and compliance sections stay on screen beside the ledger.
    for (const key of ['ledger', 'dashboard', 'compliance']) {
      void queryClient.invalidateQueries({ queryKey: [key] });
    }
  };
}

export function useAddEntry() {
  const refresh = useRefreshLedger();
  return useMutation({
    mutationFn: (entry: NewEntry) => api.post<LedgerEntry>('/ledger/entries', entry),
    onSettled: refresh,
  });
}

export function useReverseEntry(id: number) {
  const refresh = useRefreshLedger();
  return useMutation({
    mutationFn: (reason: string) =>
      api.post<LedgerEntry>(`/ledger/entries/${id}/reverse`, { reason }),
    onSettled: refresh,
  });
}

export function useUploadFile() {
  return useMutation({
    mutationFn: (file: File) => {
      const form = new FormData();
      form.append('file', file);
      return api.upload<FileRef>('/files', form);
    },
  });
}
