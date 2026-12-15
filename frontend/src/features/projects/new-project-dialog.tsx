import { useId, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { Button } from '../../components/button';
import { Dialog } from '../../components/dialog';
import { InlineError } from '../../components/inline-error';
import { Select } from '../../components/select';
import { TextArea } from '../../components/text-area';
import { TextField } from '../../components/text-field';
import { ApiError } from '../../lib/api';
import type { Term } from '../../lib/types';
import { useCreateProject, useUserOptions } from './api';
import { UserPicker } from './user-picker';

type Errors = Partial<Record<string, string>>;

/** Mounted only while open, so every opening starts with an empty form. */
export function NewProjectDialog({ terms, onClose }: { terms: Term[]; onClose: () => void }) {
  const formId = useId();
  const navigate = useNavigate();
  const users = useUserOptions();
  const create = useCreateProject();

  const [title, setTitle] = useState('');
  const [termId, setTermId] = useState('');
  const [venue, setVenue] = useState('');
  const [startsOn, setStartsOn] = useState('');
  const [endsOn, setEndsOn] = useState('');
  const [description, setDescription] = useState('');
  const [headId, setHeadId] = useState<number | null>(null);
  const [coHeadId, setCoHeadId] = useState<number | null>(null);
  const [invalid, setInvalid] = useState<Errors>({});

  const current = terms.find((term) => term.isCurrent);
  const chosenTerm = termId || (current ? String(current.id) : '');
  const termOptions = [
    ...(current ? [] : [{ value: '', label: 'Choose a term' }]),
    ...terms.map((term) => ({ value: String(term.id), label: term.label })),
  ];
  const serverFields = create.error instanceof ApiError ? create.error.fields : undefined;
  const errors: Errors = { ...serverFields, ...invalid };
  const people = users.data ?? [];

  function submit(event: FormEvent) {
    event.preventDefault();
    if (create.isPending) return;
    const found: Errors = {};
    if (!title.trim()) found.title = 'Enter a title';
    if (!chosenTerm) found.termId = 'Choose a term';
    if (startsOn && endsOn && endsOn < startsOn)
      found.endsOn = 'End date must be on or after the start date';
    setInvalid(found);
    if (Object.keys(found).length > 0) return;

    create.mutate(
      {
        title: title.trim(),
        termId: Number(chosenTerm),
        venue: venue.trim() || undefined,
        description: description.trim() || undefined,
        startsOn: startsOn || undefined,
        endsOn: endsOn || undefined,
        headId: headId ?? undefined,
        coHeadId: coHeadId ?? undefined,
      },
      // Not called if the dialog was closed meanwhile, so nobody is moved against their will.
      { onSuccess: (project) => void navigate(`/projects/${project.id}`) },
    );
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title="New project"
      actions={
        <>
          <Button variant="secondary" onClick={onClose}>
            Close form
          </Button>
          <Button type="submit" form={formId} busy={create.isPending}>
            Create project
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-4">
        <TextField
          label="Title"
          required
          value={title}
          error={errors.title}
          onChange={(event) => setTitle(event.target.value)}
        />
        <Select
          label="Term"
          options={termOptions}
          value={chosenTerm}
          error={errors.termId}
          onChange={(event) => setTermId(event.target.value)}
        />
        <TextField
          label="Venue"
          value={venue}
          error={errors.venue}
          onChange={(event) => setVenue(event.target.value)}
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
        <TextArea
          label="Description"
          value={description}
          error={errors.description}
          onChange={(event) => setDescription(event.target.value)}
        />
        <UserPicker
          label="Head"
          users={people.filter((user) => user.id !== coHeadId)}
          value={headId}
          error={errors.headId}
          onChange={setHeadId}
        />
        <UserPicker
          label="Co-head"
          users={people.filter((user) => user.id !== headId)}
          value={coHeadId}
          error={errors.coHeadId}
          onChange={setCoHeadId}
        />
        {users.isError && (
          <InlineError what="People failed to load" onRetry={() => void users.refetch()} />
        )}
        {create.isError && (
          <div>
            <InlineError what="Project not created" />
            <p className="text-sm text-ink/70">{create.error.message}</p>
          </div>
        )}
      </form>
    </Dialog>
  );
}
