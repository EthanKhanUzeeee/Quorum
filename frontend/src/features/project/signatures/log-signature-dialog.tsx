import { X } from 'lucide-react';
import { useId, useState, type FormEvent } from 'react';
import { Button } from '../../../components/button';
import { Dialog } from '../../../components/dialog';
import { FileDrop } from '../../../components/file-drop';
import { IconButton } from '../../../components/icon-button';
import { Label } from '../../../components/label';
import { TextField } from '../../../components/text-field';
import { SaveError } from '../overview/save-error';
import { useLogSignature, type SignatureSlot } from './api';

function today(): string {
  // en-CA writes the local date as YYYY-MM-DD.
  return new Date().toLocaleDateString('en-CA');
}

/** Mounted only while open, so every opening starts blank. */
export function LogSignatureDialog({
  slot,
  signatoryName,
  onClose,
}: {
  slot: SignatureSlot;
  signatoryName: string;
  onClose: () => void;
}) {
  const formId = useId();
  const log = useLogSignature(slot);
  const [signedOn, setSignedOn] = useState(today);
  const [photo, setPhoto] = useState<File | null>(null);
  const [missing, setMissing] = useState(false);

  const close = () => {
    if (!log.isPending) onClose();
  };

  function submit(event: FormEvent) {
    event.preventDefault();
    if (log.isPending) return;
    setMissing(!signedOn);
    if (!signedOn) return;
    log.mutate({ signedOn, photo }, { onSuccess: onClose });
  }

  return (
    <Dialog
      open
      onClose={close}
      title="Log signature"
      actions={
        <>
          <Button variant="secondary" disabled={log.isPending} onClick={close}>
            Close form
          </Button>
          <Button type="submit" form={formId} busy={log.isPending}>
            Save signature
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-4">
        <p className="text-sm text-ink/70">
          {signatoryName}. The third signature of a package locks its documents.
        </p>
        <TextField
          label="Date signed"
          type="date"
          required
          className="font-mono tabular-nums"
          value={signedOn}
          error={missing ? 'Enter a date' : undefined}
          onChange={(event) => setSignedOn(event.target.value)}
        />
        <div className="flex flex-col gap-2">
          <Label>Signed page (optional)</Label>
          {photo ? (
            <div className="flex items-center justify-between gap-2">
              <span className="min-w-0 text-sm break-all">{photo.name}</span>
              <IconButton
                icon={X}
                label="Remove photo"
                disabled={log.isPending}
                onClick={() => setPhoto(null)}
              />
            </div>
          ) : (
            <FileDrop label="Add photo" disabled={log.isPending} onFile={setPhoto} />
          )}
        </div>
        <SaveError what="Signature not saved" error={log.error} />
      </form>
    </Dialog>
  );
}
