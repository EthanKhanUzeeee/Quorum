import { Link } from 'react-router';
import { Amount } from '../../components/amount';
import { cx, monoLabel } from '../../components/styles';
import type { LedgerEntry } from '../../lib/types';
import { dateParts, formatDate } from '../ledger/format';
import { Tile } from './tile';

function EntryRow({ entry }: { entry: LedgerEntry }) {
  const { month, day } = dateParts(entry.occurredOn);
  return (
    <li className="border-b border-line last:border-b-0">
      <Link
        to={`/ledger/${entry.id}`}
        className={cx(
          'flex h-14 items-center gap-3 border-l-4 pl-3 transition duration-150 ease-out hover:bg-ice focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue active:scale-[0.98] motion-reduce:transition-none',
          entry.entryType === 'addition' ? 'border-l-add' : 'border-l-deduct',
        )}
      >
        <time
          dateTime={entry.occurredOn}
          title={formatDate(entry.occurredOn)}
          className="flex w-8 shrink-0 flex-col items-center font-mono"
        >
          <span className={cx(monoLabel, 'text-ink/60')}>{month}</span>
          <span className="text-base leading-5">{day}</span>
        </time>
        <span className="min-w-0 flex-1 truncate text-sm">{entry.description}</span>
        <Amount
          entryType={entry.entryType}
          centavos={entry.amountCentavos}
          className="shrink-0 text-sm"
        />
      </Link>
    </li>
  );
}

export function RecentEntries({
  entries,
  className,
}: {
  entries: LedgerEntry[];
  className?: string;
}) {
  return (
    <Tile title="Recent ledger" className={className}>
      {entries.length > 0 ? (
        <ul>
          {entries.map((entry) => (
            <EntryRow key={entry.id} entry={entry} />
          ))}
        </ul>
      ) : (
        <p className="text-sm text-ink/70">No entries yet.</p>
      )}
    </Tile>
  );
}
