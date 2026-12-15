import { useId, useState, type FormEvent } from 'react';
import { Button } from '../../../components/button';
import { Dialog } from '../../../components/dialog';
import { InlineError } from '../../../components/inline-error';
import { ApiError } from '../../../lib/api';
import { useUserOptions } from '../../projects/api';
import { UserPicker } from '../../projects/user-picker';
import { useAssignHeads, type ProjectDetail } from '../use-project';
import { SaveError } from './save-error';

export function AssignHeadsDialog({
  project,
  onClose,
}: {
  project: ProjectDetail;
  onClose: () => void;
}) {
  const formId = useId();
  const users = useUserOptions();
  const assign = useAssignHeads(project.id);
  const [headId, setHeadId] = useState(project.head?.id ?? null);
  const [coHeadId, setCoHeadId] = useState(project.coHead?.id ?? null);

  // A head who has since been deactivated is not in the options but still has to show by name.
  const people = [...(users.data ?? [])];
  for (const person of [project.head, project.coHead]) {
    if (person && !people.some((user) => user.id === person.id)) people.push(person);
  }
  const fields = assign.error instanceof ApiError ? assign.error.fields : undefined;

  function submit(event: FormEvent) {
    event.preventDefault();
    if (assign.isPending) return;
    assign.mutate({ headId, coHeadId }, { onSuccess: onClose });
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title="Assign heads"
      actions={
        <>
          <Button variant="secondary" onClick={onClose}>
            Close form
          </Button>
          <Button type="submit" form={formId} busy={assign.isPending}>
            Save heads
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-4">
        <UserPicker
          label="Head"
          users={people.filter((user) => user.id !== coHeadId)}
          value={headId}
          error={fields?.headId}
          onChange={setHeadId}
        />
        <UserPicker
          label="Co-head"
          users={people.filter((user) => user.id !== headId)}
          value={coHeadId}
          error={fields?.coHeadId}
          onChange={setCoHeadId}
        />
        {users.isError && (
          <InlineError what="People failed to load" onRetry={() => void users.refetch()} />
        )}
        <SaveError what="Heads not saved" error={assign.error} />
      </form>
    </Dialog>
  );
}
