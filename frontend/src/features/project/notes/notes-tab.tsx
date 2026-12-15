import { useState, type FormEvent } from 'react';
import { Button } from '../../../components/button';
import { Card } from '../../../components/card';
import { TextArea } from '../../../components/text-area';
import { cx, monoLabel } from '../../../components/styles';
import { SaveError } from '../overview/save-error';
import { useUpdateProject, type ProjectDetail } from '../use-project';
import { EditLogList } from './edit-log-list';

const fields = [
  { key: 'executionNotes', label: 'Execution notes' },
  { key: 'budgetGapNotes', label: 'Budget gap notes' },
] as const;

type Draft = Partial<Record<(typeof fields)[number]['key'], string>>;

export function NotesTab({ project }: { project: ProjectDetail }) {
  const update = useUpdateProject(project.id);
  // Holds only what was typed, so untouched fields follow the server.
  const [draft, setDraft] = useState<Draft>({});
  const editable = project.canEdit && project.status !== 'cancelled';

  const changes: Draft = {};
  for (const { key } of fields) {
    if (draft[key] !== undefined && draft[key] !== project[key]) changes[key] = draft[key];
  }
  const dirty = Object.keys(changes).length > 0;

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!dirty || update.isPending) return;
    update.mutate(changes, { onSuccess: () => setDraft({}) });
  }

  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <Card className="flex min-w-0 flex-col gap-4">
        {editable ? (
          <form onSubmit={submit} className="flex flex-col gap-4">
            {fields.map(({ key, label }) => (
              <TextArea
                key={key}
                label={label}
                value={draft[key] ?? project[key]}
                readOnly={update.isPending}
                onChange={(event) => setDraft({ ...draft, [key]: event.target.value })}
              />
            ))}
            <Button type="submit" busy={update.isPending} disabled={!dirty} className="self-end">
              Save notes
            </Button>
          </form>
        ) : (
          fields.map(({ key, label }) => (
            <section key={key} className="flex flex-col gap-1">
              <h2 className={cx(monoLabel, 'text-ink/60')}>{label}</h2>
              <p className="text-base break-words whitespace-pre-wrap">
                {project[key] || 'No notes yet.'}
              </p>
            </section>
          ))
        )}
        <SaveError what="Notes not saved" error={update.error} />
      </Card>
      <EditLogList projectId={project.id} />
    </div>
  );
}
