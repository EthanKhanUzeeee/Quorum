import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import type { ProjectCard } from '../../lib/types';
import type { AuditableDocType } from '../audit/audit-dialog';

export type ComplianceCard = ProjectCard & {
  segments: { done: number; waiting: number; total: number };
  nextStep: string;
};

export type ColumnKey = 'pre_docs' | 'to_audit' | 'signatures' | 'post_docs' | 'cleared';

export type ComplianceColumn = { key: ColumnKey; label: string; projects: ComplianceCard[] };

// The card has no field for the pending document, only the next step that names it.
const auditSteps: Record<string, AuditableDocType> = {
  'AUDIT · Budget proposal': 'budget_proposal',
  'AUDIT · Liquidation report': 'liquidation_report',
};

export function pendingDocType(card: ComplianceCard): AuditableDocType | undefined {
  return auditSteps[card.nextStep];
}

/** An empty term id asks for the current term, which the API picks itself. */
export function useCompliance(termId: string) {
  return useQuery({
    queryKey: ['compliance', termId],
    queryFn: ({ signal }) => {
      const query = termId ? `?${new URLSearchParams({ termId })}` : '';
      return api.get<{ columns: ComplianceColumn[] }>(`/compliance${query}`, { signal });
    },
  });
}
