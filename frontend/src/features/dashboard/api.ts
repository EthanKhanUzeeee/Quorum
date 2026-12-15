import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import type { LedgerEntry, ProjectCard, ProjectStatus, Term } from '../../lib/types';
import type { LedgerSummary } from '../ledger/api';

export type DashboardData = {
  summary: LedgerSummary;
  currentTerm: Term | null;
  projectsByStatus: Record<ProjectStatus, number>;
  toAuditCount: number;
  missingSignatures: number;
  recentEntries: LedgerEntry[];
  myProjects: ProjectCard[];
  upcoming: ProjectCard[];
};

export function useDashboard() {
  return useQuery({
    queryKey: ['dashboard'],
    queryFn: ({ signal }) => api.get<DashboardData>('/dashboard', { signal }),
    // Ledger entries, uploads and audits made elsewhere do not invalidate this key.
    refetchOnMount: 'always',
  });
}
