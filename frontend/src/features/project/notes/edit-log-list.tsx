import { Button } from '../../../components/button';
import { Card } from '../../../components/card';
import { InlineError } from '../../../components/inline-error';
import { Skeleton } from '../../../components/skeleton';
import { cx, monoLabel } from '../../../components/styles';
import type { EditLog, UserRef } from '../../../lib/types';
import { formatDateTime } from '../../ledger/format';
import { useUserOptions } from '../../projects/api';
import { useEditLogs } from '../use-project';

const fieldLabels: Record<string, string> = {
  title: 'Title',
  description: 'Description',
  venue: 'Venue',
  startsOn: 'Start date',
  endsOn: 'End date',
  executionNotes: 'Execution notes',
  budgetGapNotes: 'Budget gap notes',
  headId: 'Head',
  coHeadId: 'Co-head',
  status: 'Status',
};

function formatValue(field: string, value: unknown, users: UserRef[]): string {
  if (value === null || value === undefined || value === '') return '(empty)';
  // The log stores heads as user ids, which mean nothing to a reader.
  if ((field === 'headId' || field === 'coHeadId') && typeof value === 'number') {
    return users.find((user) => user.id === value)?.name ?? `User #${value}`;
  }
  return typeof value === 'object' ? JSON.stringify(value) : String(value);
}

function Entry({ log, users }: { log: EditLog; users: UserRef[] }) {
  return (
    <li className="flex flex-col gap-1 border-t border-line py-3">
      <span className="text-sm font-semibold break-words">{log.editorName}</span>
      <span className="text-sm break-words">{log.note}</span>
      {Object.entries(log.changes).map(([field, { from, to }]) => (
        <span key={field} className="text-sm break-words text-ink/70">
          {fieldLabels[field] ?? field}: {formatValue(field, from, users)} →{' '}
          {formatValue(field, to, users)}
        </span>
      ))}
      <time dateTime={log.createdAt} className="font-mono text-xs text-ink/70 tabular-nums">
        {formatDateTime(log.createdAt)}
      </time>
    </li>
  );
}

export function EditLogList({ projectId }: { projectId: number }) {
  const logs = useEditLogs(projectId);
  const users = useUserOptions().data ?? [];
  const items = logs.data?.pages.flatMap((page) => page.items);

  return (
    <Card className="flex min-w-0 flex-col gap-3">
      <h2 className={cx(monoLabel, 'text-ink/60')}>Edit log</h2>
      {items && items.length === 0 && <p className="text-sm text-ink/70">No edits yet.</p>}
      {items && items.length > 0 && (
        <ul aria-label="Edit log" className="flex flex-col">
          {items.map((log) => (
            <Entry key={log.id} log={log} users={users} />
          ))}
        </ul>
      )}
      {!items && !logs.isError && <Skeleton shape="row" />}
      {logs.isError && (
        <InlineError
          what="Edit log failed to load"
          onRetry={() => void (logs.isFetchNextPageError ? logs.fetchNextPage() : logs.refetch())}
        />
      )}
      {logs.hasNextPage && (
        <Button
          variant="secondary"
          busy={logs.isFetchingNextPage}
          onClick={() => void logs.fetchNextPage()}
          className="self-center"
        >
          Load more
        </Button>
      )}
    </Card>
  );
}
