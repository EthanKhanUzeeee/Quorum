import { useId, useState, type FormEvent } from 'react';
import { Button } from '../../components/button';
import { Dialog } from '../../components/dialog';
import { InlineError } from '../../components/inline-error';
import { TextField } from '../../components/text-field';
import { ApiError } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import type { Role, User } from '../../lib/types';
import { useUpdateUser, type UserChanges } from './api';
import { allRoles } from './form';
import { RolesField } from './roles-field';
import { Checkbox } from './checkbox';

type Errors = Partial<Record<string, string>>;

export function EditPersonDialog({ person, onClose }: { person: User; onClose: () => void }) {
  const formId = useId();
  const { user: me, retry: reloadMe } = useAuth();
  const update = useUpdateUser(person.id);

  const [name, setName] = useState(person.name);
  const [roles, setRoles] = useState<Role[]>(person.roles);
  const [active, setActive] = useState(person.active);
  const [invalid, setInvalid] = useState<Errors>({});

  const error = update.error instanceof ApiError ? update.error : undefined;
  // On this endpoint the contract uses 409 only for the last active admin.
  const lastAdmin = error?.status === 409;
  const errors: Errors = { ...error?.fields, ...invalid };

  function submit(event: FormEvent) {
    event.preventDefault();
    if (update.isPending) return;
    const found: Errors = {};
    if (person.name && !name.trim()) found.name = 'Enter a name';
    if (roles.length === 0) found.roles = 'Pick at least one role';
    setInvalid(found);
    if (Object.keys(found).length > 0) return;

    const changes: UserChanges = {};
    if (name.trim() !== person.name) changes.name = name.trim();
    if (allRoles.some((role) => roles.includes(role) !== person.roles.includes(role)))
      changes.roles = roles;
    if (active !== person.active) changes.active = active;
    if (Object.keys(changes).length === 0) return onClose();

    update.mutate(changes, {
      onSuccess: () => {
        // Changing yourself can remove your own access, so the guards need the new roles.
        if (person.id === me?.id) reloadMe();
        onClose();
      },
    });
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title="Edit person"
      actions={
        <>
          <Button variant="secondary" onClick={onClose}>
            Close form
          </Button>
          <Button type="submit" form={formId} busy={update.isPending}>
            Save changes
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-4">
        <p className="font-mono text-sm break-all text-ink/70">{person.email}</p>
        <TextField
          label="Name"
          value={name}
          error={errors.name}
          onChange={(event) => setName(event.target.value)}
        />
        <RolesField value={roles} onChange={setRoles} error={errors.roles} />
        <Checkbox
          label="Active"
          role="switch"
          checked={active}
          onChange={(event) => setActive(event.target.checked)}
        />
        {lastAdmin && <InlineError what="Keep at least one admin" />}
        {update.isError && !lastAdmin && (
          <div>
            <InlineError what="Changes not saved" />
            <p className="text-sm text-ink/70">{update.error.message}</p>
          </div>
        )}
      </form>
    </Dialog>
  );
}
