import { useId, useState, type FormEvent } from 'react';
import { Button } from '../../components/button';
import { Dialog } from '../../components/dialog';
import { InlineError } from '../../components/inline-error';
import { Select } from '../../components/select';
import { TextField } from '../../components/text-field';
import { ApiError } from '../../lib/api';
import type { Role } from '../../lib/types';
import { useAddUser, useTerms } from './api';
import { emailError, normalizeEmail } from './form';
import { RolesField } from './roles-field';

type Errors = Partial<Record<string, string>>;

/** Mounted only while open, so every opening starts with an empty form. */
export function AddPersonDialog({ onClose }: { onClose: () => void }) {
  const formId = useId();
  const terms = useTerms();
  const add = useAddUser();

  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [roles, setRoles] = useState<Role[]>(['member']);
  // null until the admin picks, so the current term can be preselected once terms load.
  const [termId, setTermId] = useState<string | null>(null);
  const [invalid, setInvalid] = useState<Errors>({});

  const current = terms.data?.find((term) => term.isCurrent);
  const chosenTerm = termId ?? (current ? String(current.id) : '');
  const termOptions = [
    { value: '', label: 'No term' },
    ...(terms.data ?? []).map((term) => ({ value: String(term.id), label: term.label })),
  ];
  const serverFields = add.error instanceof ApiError ? add.error.fields : undefined;
  const errors: Errors = { ...serverFields, ...invalid };

  function submit(event: FormEvent) {
    event.preventDefault();
    if (add.isPending) return;
    const found: Errors = {};
    const badEmail = emailError(email);
    if (badEmail) found.email = badEmail;
    if (roles.length === 0) found.roles = 'Pick at least one role';
    setInvalid(found);
    if (Object.keys(found).length > 0) return;

    add.mutate(
      {
        email: normalizeEmail(email),
        name: name.trim() || undefined,
        roles,
        joinedTermId: chosenTerm ? Number(chosenTerm) : undefined,
      },
      { onSuccess: onClose },
    );
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title="Add person"
      actions={
        <>
          <Button variant="secondary" onClick={onClose}>
            Close form
          </Button>
          <Button type="submit" form={formId} busy={add.isPending}>
            Add person
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-4">
        <TextField
          label="Email"
          type="email"
          required
          value={email}
          error={errors.email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <TextField
          label="Name"
          value={name}
          error={errors.name}
          onChange={(event) => setName(event.target.value)}
        />
        <RolesField value={roles} onChange={setRoles} error={errors.roles} />
        <Select
          label="Joined term"
          options={termOptions}
          value={chosenTerm}
          error={errors.joinedTermId}
          onChange={(event) => setTermId(event.target.value)}
        />
        {terms.isError && (
          <InlineError what="Terms failed to load" onRetry={() => void terms.refetch()} />
        )}
        {add.isError && (
          <div>
            <InlineError what="Person not added" />
            <p className="text-sm text-ink/70">{add.error.message}</p>
          </div>
        )}
      </form>
    </Dialog>
  );
}
