import { useMutation } from '@tanstack/react-query';
import { api } from '../../../lib/api';
import type { Extraction, ExtractionRow, LedgerEntry } from '../../../lib/types';
import { useRefreshProject } from '../documents/api';

export type ExtractionKind = Extraction['kind'];

export type ManualFigures = { kind: ExtractionKind; documentId?: number; rows: ExtractionRow[] };

export type Confirmation = { extraction: Extraction; entries: LedgerEntry[] };

// Every write refreshes on failure too: a 409 means the figures on screen are out of date.
function useFiguresMutation<Input, Output>(send: (input: Input) => Promise<Output>) {
  const refresh = useRefreshProject();
  return useMutation({ mutationFn: send, onSettled: refresh });
}

export function useReadDocument() {
  return useFiguresMutation(({ documentId, kind }: { documentId: number; kind: ExtractionKind }) =>
    api.post<Extraction>(`/documents/${documentId}/extractions`, { kind }),
  );
}

export function useEnterFigures(projectId: number) {
  return useFiguresMutation((figures: ManualFigures) =>
    api.post<Extraction>(`/projects/${projectId}/extractions`, figures),
  );
}

export function useSaveRows(extractionId: number) {
  return useFiguresMutation((rows: ExtractionRow[]) =>
    api.patch<Extraction>(`/extractions/${extractionId}`, { rows }),
  );
}

export function useDiscardFigures(extractionId: number) {
  return useFiguresMutation(() => api.post<Extraction>(`/extractions/${extractionId}/discard`));
}

export function useConfirmFigures(extractionId: number) {
  return useFiguresMutation((occurredOn: string) =>
    api.post<Confirmation>(`/extractions/${extractionId}/confirm`, { occurredOn }),
  );
}
