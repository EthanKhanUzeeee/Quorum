import { useMutation } from '@tanstack/react-query';
import { api } from '../../lib/api';
import type { Document as ProjectDocument } from '../../lib/types';
import { useRefreshProject } from '../project/documents/api';

export type AuditInput = {
  decision: 'audited' | 'rejected';
  note?: string;
  reserveCentavos?: number;
};

export function useAuditDocument(documentId: number) {
  const refresh = useRefreshProject();
  return useMutation({
    mutationFn: (input: AuditInput) =>
      api.post<ProjectDocument>(`/documents/${documentId}/audit`, input),
    onSettled: refresh,
  });
}
