import { Link, useLocation } from 'react-router';
import { Amount } from '../../components/amount';
import { Button } from '../../components/button';
import { Chip } from '../../components/chip';
import { EmptyState } from '../../components/empty-state';
import { InlineError } from '../../components/inline-error';
import { Skeleton } from '../../components/skeleton';
import { cx, monoLabel } from '../../components/styles';
import type { LedgerEntry } from '../../lib/types';
import { useLedgerEntries } from './api';
import { useLedgerFilters } from './filters';
import { dateParts, formatDate } from './format';

function EntryRow({ entry, selected }: { entry: LedgerEntry; selected: boolean }) {
  const { search } = useLocation();
  const { month, day } = dateParts(entry.occurredOn);
  return (
    <li className="border-b border-line last:border-b-0">
      <Link
        to={{ pathname: `/ledger/${entry.id}`, search }}
        // Lets the drawer close by going back instead of adding another history step.
        state={{ fromList: true }}
        aria-current={selected ? 'true' : undefined}
        className={cx(
          'flex h-14 items-center gap-3 border-l-4 pr-4 pl-3 transition duration-150 ease-out hover:bg-ice focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue active:scale-[0.98] motion-reduce:transition-none',
          entry.entryType === 'addition' ? 'border-l-add' : 'border-l-deduct',
          selected && 'bg-ice',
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
        <span className="flex min-w-0 flex-1 flex-col md:flex-row md:items-center md:gap-3">
          <span className="truncate text-sm">{entry.description}</span>
          {entry.project && (
            <span className="flex min-w-0">
              <Chip className="max-w-full">
                <span className="truncate">{entry.project.title}</span>
              </Chip>
            </span>
          )}
        </span>
        <Amount
          entryType={entry.entryType}
          centavos={entry.amountCentavos}
          className="shrink-0 text-sm"
        />
      </Link>
    </li>
  );
}

export function LedgerList({ selectedId }: { selectedId: number | null }) {
  const { filters } = useLedgerFilters();
  const query = useLedgerEntries(filters);

  if (!query.data) {
    if (query.isError) {
      return <InlineError what="Entries failed to load" onRetry={() => void query.refetch()} />;
    }
    return (
      <div className="rounded-2xl border border-line bg-surface px-4 shadow-card">
        {[0, 1, 2, 3, 4].map((row) => (
          <Skeleton key={row} shape="row" className="last:border-b-0" />
        ))}
      </div>
    );
  }

  // A new entry posted between two page loads shifts the pages and repeats a row.
  const entries = [
    ...new Map(
      query.data.pages.flatMap((page) => page.items).map((entry) => [entry.id, entry]),
    ).values(),
  ];

  if (entries.length === 0) {
    const filtered = Boolean(
      filters.q.trim() || filters.type !== 'all' || filters.category || filters.termId,
    );
    return (
      <EmptyState message={filtered ? 'No entries match these filters.' : 'No entries yet.'} />
    );
  }

  return (
    <div className="flex flex-col items-center gap-4">
      <ul
        aria-label="Ledger entries"
        className="w-full overflow-hidden rounded-2xl border border-line bg-surface shadow-card"
      >
        {entries.map((entry) => (
          <EntryRow key={entry.id} entry={entry} selected={entry.id === selectedId} />
        ))}
      </ul>
      {query.isError && (
        <InlineError
          what="Entries failed to load"
          onRetry={() =>
            void (query.isFetchNextPageError ? query.fetchNextPage() : query.refetch())
          }
        />
      )}
      {query.hasNextPage && !query.isError && (
        <Button
          variant="secondary"
          busy={query.isFetchingNextPage}
          onClick={() => void query.fetchNextPage()}
        >
          Load more
        </Button>
      )}
    </div>
  );
}
