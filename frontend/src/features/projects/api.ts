import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import type { ProjectCard, UserRef } from '../../lib/types';
import type { StatusTab } from './filters';

export const PAGE_SIZE = 24;

type Page<T> = { items: T[]; page: number; pageSize: number; total: number };

// The API takes a comma separated list, so one tab can cover several statuses and still paginate.
const tabStatuses: Record<Exclude<StatusTab, 'all'>, string> = {
  in_progress: 'draft,pre_event,approved,post_event',
  cleared: 'cleared',
  cancelled: 'cancelled',
};

export type ProjectsRequest = {
  status: StatusTab;
  q: string;
  /** Empty string means every term. */
  termId: string;
  headId: number | null;
  page: number;
};

export type NewProject = {
  title: string;
  termId: number;
  description?: string;
  venue?: string;
  startsOn?: string;
  endsOn?: string;
  headId?: number;
  coHeadId?: number;
};

function projectsPath({ status, q, termId, headId, page }: ProjectsRequest): string {
  const params = new URLSearchParams();
  if (status !== 'all') params.set('status', tabStatuses[status]);
  if (q.trim()) params.set('q', q.trim());
  if (termId) params.set('termId', termId);
  if (headId !== null) params.set('headId', String(headId));
  params.set('page', String(page));
  params.set('pageSize', String(PAGE_SIZE));
  return `/projects?${params}`;
}

/** Pass null while the request is not known yet (current term or user still loading). */
export function useProjects(request: ProjectsRequest | null) {
  const path = request && projectsPath(request);
  return useQuery({
    queryKey: ['projects', 'list', path],
    queryFn: ({ signal }) => api.get<Page<ProjectCard>>(path!, { signal }),
    enabled: path !== null,
  });
}

export function useUserOptions() {
  return useQuery({
    queryKey: ['users', 'options'],
    queryFn: ({ signal }) => api.get<UserRef[]>('/users/options', { signal }),
  });
}

export function useCreateProject() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (project: NewProject) => api.post<{ id: number }>('/projects', project),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['projects'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['compliance'] });
    },
  });
}
