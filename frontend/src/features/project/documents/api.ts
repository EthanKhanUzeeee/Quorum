import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../../lib/api';
import type { DocType, Document as ProjectDocument } from '../../../lib/types';

/**
 * A document, audit or signature write can move the status, checklist, locks and reserve, so all of
 * it is read again. The promise is returned to keep the button busy until the screen is current.
 */
export function useRefreshProject() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all(
      ['projects', 'dashboard', 'ledger', 'compliance'].map((key) =>
        queryClient.invalidateQueries({ queryKey: [key] }),
      ),
    );
}

export function useUploadDocument(projectId: number, docType: DocType) {
  const refresh = useRefreshProject();
  return useMutation({
    mutationFn: (file: File) => {
      const form = new FormData();
      form.append('docType', docType);
      form.append('file', file);
      return api.upload<ProjectDocument>(`/projects/${projectId}/documents`, form);
    },
    // On failure too: a 409 means the project on screen is out of date.
    onSettled: refresh,
  });
}

export function useDocumentHistory(projectId: number, docType: DocType) {
  return useQuery({
    queryKey: ['projects', 'documents', projectId, docType],
    queryFn: ({ signal }) =>
      api.get<ProjectDocument[]>(`/projects/${projectId}/documents?docType=${docType}`, { signal }),
  });
}
