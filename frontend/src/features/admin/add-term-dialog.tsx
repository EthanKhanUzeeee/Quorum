import { useId, useState, type FormEvent } from 'react';
import { Button } from '../../components/button';
import { Dialog } from '../../components/dialog';
import { InlineError } from '../../components/inline-error';
import { TextField } from '../../components/text-field';
import { ApiError } from '../../lib/api';
import { useAddTerm } from './api';
import { Checkbox } from './checkbox';

type Errors = Partial<Record<string, string>>;

/** Mounted only while open, so every opening starts with an empty form. */
export function AddTermDialog({ onClose }: { onClose: () => void }) {
  const formId = useId();
  const add = useAddTerm();

  const [label, setLabel] = useState('');
  const [startsOn, setStartsOn] = useState('');
  const [endsOn, setEndsOn] = useState('');
  const [isCurrent, setIsCurrent] = useState(false);
  const [invalid, setInvalid] = useState<Errors>({});

  const serverFields = add.error instanceof ApiError ? add.error.fields : undefined;
  const errors: Errors = { ...serverFields, ...invalid };

  function submit(event: FormEvent) {
    event.preventDefault();
    if (add.isPending) return;
    const found: Errors = {};
    if (!label.trim()) found.label = 'Enter a label';
    if (startsOn && endsOn && endsOn < startsOn)
      found.endsOn = 'End date must be on or after the start date';
    setInvalid(found);
    if (Object.keys(found).length > 0) return;

    add.mutate(
      {
        label: label.trim(),
        startsOn: startsOn || undefined,
        endsOn: endsOn || undefined,
        isCurrent,
      },
      { onSuccess: onClose },
    );
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title="Add term"
      actions={
        <>
          <Button variant="secondary" onClick={onClose}>
            Close form
          </Button>
          <Button type="submit" form={formId} busy={add.isPending}>
            Add term
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-4">
        <TextField
          label="Label"
          required
          value={label}
          error={errors.label}
          onChange={(event) => setLabel(event.target.value)}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="Start date"
            type="date"
            value={startsOn}
            error={errors.startsOn}
            onChange={(event) => setStartsOn(event.target.value)}
          />
          <TextField
            label="End date"
            type="date"
            min={startsOn || undefined}
            value={endsOn}
            error={errors.endsOn}
            onChange={(event) => setEndsOn(event.target.value)}
          />
        </div>
        <Checkbox
          label="Make current"
          checked={isCurrent}
          onChange={(event) => setIsCurrent(event.target.checked)}
        />
        {add.isError && (
          <div>
            <InlineError what="Term not added" />
            <p className="text-sm text-ink/70">{add.error.message}</p>
          </div>
        )}
      </form>
    </Dialog>
  );
}
