import { useId, useState, type FormEvent } from 'react';
import { Button } from '../../../components/button';
import { Dialog } from '../../../components/dialog';
import { TextArea } from '../../../components/text-area';
import { useCancelProject } from '../use-project';
import { SaveError } from './save-error';

export function CancelProjectDialog({
  projectId,
  onClose,
}: {
  projectId: number;
  onClose: () => void;
}) {
  const formId = useId();
  const cancel = useCancelProject(projectId);
  const [reason, setReason] = useState('');
  const [missing, setMissing] = useState(false);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (cancel.isPending) return;
    setMissing(!reason.trim());
    if (!reason.trim()) return;
    cancel.mutate(reason.trim(), { onSuccess: onClose });
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title="Cancel project"
      actions={
        <>
          <Button variant="secondary" onClick={onClose}>
            Keep project
          </Button>
          <Button type="submit" form={formId} busy={cancel.isPending}>
            Confirm cancellation
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-4">
        <p className="text-sm text-ink/70">This cannot be undone. An active reserve is released.</p>
        <TextArea
          label="Reason"
          required
          value={reason}
          error={missing ? 'Enter a reason' : undefined}
          onChange={(event) => setReason(event.target.value)}
        />
        <SaveError what="Project not cancelled" error={cancel.error} />
      </form>
    </Dialog>
  );
}
