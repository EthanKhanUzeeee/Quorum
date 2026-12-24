import { Link } from 'react-router';
import { Amount } from '../../../components/amount';
import { Card } from '../../../components/card';
import { InlineError } from '../../../components/inline-error';
import { Skeleton } from '../../../components/skeleton';
import { cx, interactive, ledgerRowTint, monoLabel } from '../../../components/styles';
import { useSectionTo } from '../../../lib/section';
import { formatDate } from '../../ledger/format';
import { useProjectEntries } from '../use-project';

export function LedgerLinks({ projectId, count }: { projectId: number; count: number }) {
  const entries = useProjectEntries(projectId, count > 0);
  const sectionTo = useSectionTo();

  let body;
  if (count === 0) {
    body = <p className="text-sm text-ink-2">No ledger entries for this project yet.</p>;
  } else if (entries.data) {
    body = (
      <ul className="flex flex-col">
        {entries.data.items.map((entry) => (
          <li key={entry.id} className="border-t border-line">
            <Link
              to={sectionTo(`/ledger/${entry.id}`)}
              className={cx(
                'flex min-h-14 items-center justify-between gap-3 px-3 py-2',
                interactive,
                ledgerRowTint[entry.entryType],
              )}
            >
              <span className="flex min-w-0 flex-col gap-1">
                <span className="text-sm break-words">{entry.description}</span>
                <span className="font-mono text-xs text-ink-2 tabular-nums">
                  {formatDate(entry.occurredOn)}
                </span>
              </span>
              <Amount entryType={entry.entryType} centavos={entry.amountCentavos} />
            </Link>
          </li>
        ))}
      </ul>
    );
  } else if (entries.isError) {
    body = <InlineError what="Entries failed to load" onRetry={() => void entries.refetch()} />;
  } else {
    body = <Skeleton shape="row" />;
  }

  return (
    <Card className="flex flex-col gap-3">
      <h2 className={cx(monoLabel, 'text-ink-3')}>Ledger entries</h2>
      {body}
    </Card>
  );
}
