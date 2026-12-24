import { Undo2 } from 'lucide-react';
import { useId, useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { Button } from '../../components/button';
import { Dialog } from '../../components/dialog';
import { InlineError } from '../../components/inline-error';
import { TextArea } from '../../components/text-area';
import { ApiError } from '../../lib/api';
import { useSectionSearch } from '../../lib/section';
import { useReverseEntry } from './api';

function ReverseDialog({ entryId, onClose }: { entryId: number; onClose: () => void }) {
  const formId = useId();
  const navigate = useNavigate();
  const { state } = useLocation();
  const search = useSectionSearch();
  const reverse = useReverseEntry(entryId);
  const [reason, setReason] = useState('');
  const [missing, setMissing] = useState(false);
  const fieldError = reverse.error instanceof ApiError ? reverse.error.fields?.reason : undefined;
  const close = () => {
    if (!reverse.isPending) onClose();
  };

  function submit(event: FormEvent) {
    event.preventDefault();
    if (reverse.isPending) return;
    const text = reason.trim();
    setMissing(!text);
    if (!text) return;
    reverse.mutate(text, {
      onSuccess: (entry) => {
        onClose();
        // Replaces the old entry in the same drawer, so Close still returns to the list.
        void navigate({ pathname: `/ledger/${entry.id}`, search }, { state, replace: true });
      },
    });
  }

  return (
    <Dialog
      open
      onClose={close}
      title={`Reverse entry #${entryId}`}
      actions={
        <>
          <Button variant="secondary" disabled={reverse.isPending} onClick={close}>
            Cancel
          </Button>
          <Button type="submit" form={formId} busy={reverse.isPending}>
            Confirm reversal
          </Button>
        </>
      }
    >
      <form id={formId} noValidate onSubmit={submit} className="flex flex-col gap-4">
        <p className="text-sm text-ink-2">
          This posts an opposite entry for the same amount. The original stays in the ledger.
        </p>
        <TextArea
          label="Reason"
          rows={3}
          value={reason}
          error={missing ? 'Required' : fieldError}
          onChange={(event) => setReason(event.target.value)}
        />
        {reverse.error && !fieldError && (
          <div className="flex flex-col gap-1">
            <InlineError what="Reversal failed" />
            <p className="text-sm text-ink-2">{reverse.error.message}</p>
          </div>
        )}
      </form>
    </Dialog>
  );
}

export function ReverseEntry({ entryId }: { entryId: number }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="secondary" className="self-start" onClick={() => setOpen(true)}>
        <Undo2 aria-hidden size={20} strokeWidth={1.5} />
        Reverse entry
      </Button>
      {open && <ReverseDialog entryId={entryId} onClose={() => setOpen(false)} />}
    </>
  );
}
