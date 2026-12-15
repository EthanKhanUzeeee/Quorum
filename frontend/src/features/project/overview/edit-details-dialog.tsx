import { useId, useState, type FormEvent } from 'react';
import { Button } from '../../../components/button';
import { Dialog } from '../../../components/dialog';
import { TextArea } from '../../../components/text-area';
import { TextField } from '../../../components/text-field';
import { ApiError } from '../../../lib/api';
import { useUpdateProject, type ProjectChanges, type ProjectDetail } from '../use-project';
import { SaveError } from './save-error';

type Errors = Partial<Record<string, string>>;

function formValues(project: ProjectDetail) {
  return {
    title: project.title,
    venue: project.venue,
    startsOn: project.startsOn ?? '',
    endsOn: project.endsOn ?? '',
    description: project.description,
  };
}

/** Mounted only while open, so every opening starts from the saved values. */
export function EditDetailsDialog({
  project,
  onClose,
}: {
  project: ProjectDetail;
  onClose: () => void;
}) {
  const formId = useId();
  const update = useUpdateProject(project.id);
  // Compared with what the form opened with, so a refresh cannot make us undo someone's edit.
  const [initial] = useState(() => formValues(project));
  const [values, setValues] = useState(initial);
  const [invalid, setInvalid] = useState<Errors>({});

  const serverFields = update.error instanceof ApiError ? update.error.fields : undefined;
  const errors: Errors = { ...serverFields, ...invalid };
  const set = (field: keyof typeof values) => (event: { target: { value: string } }) =>
    setValues({ ...values, [field]: event.target.value });

  function submit(event: FormEvent) {
    event.preventDefault();
    if (update.isPending) return;
    const found: Errors = {};
    if (!values.title.trim()) found.title = 'Enter a title';
    if (values.startsOn && values.endsOn && values.endsOn < values.startsOn)
      found.endsOn = 'End date must be on or after the start date';
    setInvalid(found);
    if (Object.keys(found).length > 0) return;

    const changes: ProjectChanges = {};
    if (values.title !== initial.title) changes.title = values.title.trim();
    if (values.venue !== initial.venue) changes.venue = values.venue.trim();
    if (values.description !== initial.description) changes.description = values.description;
    if (values.startsOn !== initial.startsOn) changes.startsOn = values.startsOn || null;
    if (values.endsOn !== initial.endsOn) changes.endsOn = values.endsOn || null;
    if (Object.keys(changes).length === 0) {
      onClose();
      return;
    }
    update.mutate(changes, { onSuccess: onClose });
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title="Edit details"
      actions={
        <>
          <Button variant="secondary" onClick={onClose}>
            Close form
          </Button>
          <Button type="submit" form={formId} busy={update.isPending}>
            Save details
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-4">
        <TextField
          label="Title"
          required
          value={values.title}
          error={errors.title}
          onChange={set('title')}
        />
        <TextField
          label="Venue"
          value={values.venue}
          error={errors.venue}
          onChange={set('venue')}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="Start date"
            type="date"
            value={values.startsOn}
            error={errors.startsOn}
            onChange={set('startsOn')}
          />
          <TextField
            label="End date"
            type="date"
            min={values.startsOn || undefined}
            value={values.endsOn}
            error={errors.endsOn}
            onChange={set('endsOn')}
          />
        </div>
        <TextArea
          label="Description"
          value={values.description}
          error={errors.description}
          onChange={set('description')}
        />
        <SaveError what="Details not saved" error={update.error} />
      </form>
    </Dialog>
  );
}
