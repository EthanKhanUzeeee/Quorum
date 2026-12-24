import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import type {
  ChecklistItem,
  EditLog,
  LedgerEntry,
  ProjectCard,
  Reserve,
  Stage,
  UserRef,
} from '../../lib/types';

/** Only the parts of the API's ProjectDetail that this screen reads so far. */
export type ProjectDetail = ProjectCard & {
  description: string;
  executionNotes: string;
  budgetGapNotes: string;
  createdBy: UserRef;
  createdAt: string;
  updatedAt: string;
  reserve: Reserve | null;
  checklist: Record<Stage, ChecklistItem[]>;
  ledgerEntryIds: number[];
  canEdit: boolean;
  canAudit: boolean;
};

export type ProjectChanges = Partial<{
  title: string;
  description: string;
  venue: string;
  startsOn: string | null;
  endsOn: string | null;
  executionNotes: string;
  budgetGapNotes: string;
}>;

export type HeadIds = { headId: number | null; coHeadId: number | null };

type Page<T> = { items: T[]; page: number; pageSize: number; total: number };

const detailKey = (id: number) => ['projects', 'detail', id];

export function useProject(id: number | null) {
  return useQuery({
    queryKey: ['projects', 'detail', id],
    queryFn: ({ signal }) => api.get<ProjectDetail>(`/projects/${id}`, { signal }),
    enabled: id !== null,
  });
}

export function useProjectEntries(id: number, enabled: boolean) {
  return useQuery({
    // Under 'ledger', so adding or reversing an entry refreshes this list too.
    queryKey: ['ledger', 'project-entries', id],
    queryFn: ({ signal }) =>
      api.get<Page<LedgerEntry>>(`/ledger/entries?projectId=${id}&pageSize=100`, { signal }),
    enabled,
  });
}

export function useEditLogs(id: number) {
  return useInfiniteQuery({
    queryKey: ['projects', 'edit-logs', id],
    queryFn: ({ pageParam, signal }) =>
      api.get<Page<EditLog>>(`/projects/${id}/edit-logs?page=${pageParam}`, { signal }),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.page * last.pageSize < last.total ? last.page + 1 : undefined,
  });
}

function useProjectMutation<T>(id: number, send: (input: T) => Promise<ProjectDetail>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: send,
    onSuccess: (project) => queryClient.setQueryData(detailKey(id), project),
    // Refreshed on failure too: a 409 means the project on screen is out of date.
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ['projects'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['compliance'] });
      // Cancelling releases the reserve, which changes the ledger's available amount.
      void queryClient.invalidateQueries({ queryKey: ['ledger'] });
    },
  });
}

export function useUpdateProject(id: number) {
  return useProjectMutation(id, (changes: ProjectChanges) =>
    api.patch<ProjectDetail>(`/projects/${id}`, changes),
  );
}

export function useAssignHeads(id: number) {
  return useProjectMutation(id, (heads: HeadIds) =>
    api.patch<ProjectDetail>(`/projects/${id}/heads`, heads),
  );
}

export function useCancelProject(id: number) {
  return useProjectMutation(id, (reason: string) =>
    api.post<ProjectDetail>(`/projects/${id}/cancel`, { reason }),
  );
}

export function useStartPostEvent(id: number) {
  return useProjectMutation(id, () => api.post<ProjectDetail>(`/projects/${id}/start-post-event`));
}
