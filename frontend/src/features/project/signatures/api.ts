import { useMutation } from '@tanstack/react-query';
import { api } from '../../../lib/api';
import type { Signatory, Signature, Stage } from '../../../lib/types';
import { useRefreshProject } from '../documents/api';

export type SignatureSlot = { projectId: number; stage: Stage; signatory: Signatory };

const path = ({ projectId, stage, signatory }: SignatureSlot) =>
  `/projects/${projectId}/signatures/${stage}/${signatory}`;

export function useLogSignature(slot: SignatureSlot) {
  const refresh = useRefreshProject();
  return useMutation({
    mutationFn: ({ signedOn, photo }: { signedOn: string; photo: File | null }) => {
      const form = new FormData();
      form.append('signedOn', signedOn);
      if (photo) form.append('photo', photo);
      return api.put<Signature>(path(slot), form);
    },
    onSettled: refresh,
  });
}

export function useUndoSignature(slot: SignatureSlot) {
  const refresh = useRefreshProject();
  return useMutation({
    mutationFn: () => api.delete(path(slot)),
    onSettled: refresh,
  });
}
