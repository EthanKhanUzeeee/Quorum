import { Button } from '../../components/button';
import { Dialog } from '../../components/dialog';
import { InlineError } from '../../components/inline-error';
import type { Term } from '../../lib/types';
import { useSetCurrentTerm } from './api';

export function SetCurrentDialog({ term, onClose }: { term: Term; onClose: () => void }) {
  const setCurrent = useSetCurrentTerm();

  return (
    <Dialog
      open
      onClose={onClose}
      title="Set current term"
      actions={
        <>
          <Button variant="secondary" onClick={onClose}>
            Keep as is
          </Button>
          <Button
            busy={setCurrent.isPending}
            onClick={() => setCurrent.mutate(term.id, { onSuccess: onClose })}
          >
            Set current term
          </Button>
        </>
      }
    >
      <p>Make {term.label} the current term? New projects will default to it.</p>
      {setCurrent.isError && (
        <div>
          <InlineError what="Term not changed" />
          <p className="text-sm text-ink/70">{setCurrent.error.message}</p>
        </div>
      )}
    </Dialog>
  );
}
