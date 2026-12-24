import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import type { Role, Term, User } from '../../lib/types';

const PAGE_SIZE = 50;

type Page<T> = { items: T[]; page: number; pageSize: number; total: number };

export type ActiveFilter = 'all' | 'true' | 'false';

export type RosterFilters = { q: string; role: Role | ''; active: ActiveFilter };

export type NewUser = { email: string; name?: string; roles: Role[]; joinedTermId?: number };

export type UserChanges = { name?: string; roles?: Role[]; active?: boolean };

export type NewTerm = { label: string; startsOn?: string; endsOn?: string; isCurrent: boolean };

function usersPath({ q, role, active }: RosterFilters, page: number): string {
  const params = new URLSearchParams();
  if (q.trim()) params.set('q', q.trim());
  if (role) params.set('role', role);
  if (active !== 'all') params.set('active', active);
  params.set('page', String(page));
  params.set('pageSize', String(PAGE_SIZE));
  return `/users?${params}`;
}

export function useUsers(filters: RosterFilters) {
  return useInfiniteQuery({
    queryKey: ['users', 'roster', usersPath(filters, 1)],
    queryFn: ({ pageParam, signal }) =>
      api.get<Page<User>>(usersPath(filters, pageParam), { signal }),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.page * last.pageSize < last.total ? last.page + 1 : undefined,
  });
}

export function useTerms() {
  return useQuery({
    queryKey: ['terms'],
    queryFn: ({ signal }) => api.get<Term[]>('/terms', { signal }),
  });
}

// Refreshed on failure too: a lost answer may still have saved.
function useRefresh(...keys: string[]) {
  const queryClient = useQueryClient();
  return () => {
    for (const key of keys) void queryClient.invalidateQueries({ queryKey: [key] });
  };
}

export function useAddUser() {
  const refresh = useRefresh('users');
  return useMutation({
    mutationFn: (user: NewUser) => api.post<User>('/users', user),
    onSettled: refresh,
  });
}

export function useUpdateUser(id: number) {
  const refresh = useRefresh('users');
  return useMutation({
    mutationFn: (changes: UserChanges) => api.patch<User>(`/users/${id}`, changes),
    onSettled: refresh,
  });
}

export function useAddTerm() {
  const refresh = useRefresh('terms', 'dashboard');
  return useMutation({
    mutationFn: (term: NewTerm) => api.post<Term>('/terms', term),
    onSettled: refresh,
  });
}

export function useSetCurrentTerm() {
  const refresh = useRefresh('terms', 'dashboard', 'compliance');
  return useMutation({
    mutationFn: (id: number) => api.patch<Term>(`/terms/${id}`, { isCurrent: true }),
    onSettled: refresh,
  });
}
