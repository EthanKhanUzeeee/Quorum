import { useState } from 'react';
import { Button } from '../../components/button';
import { EmptyState } from '../../components/empty-state';
import { InlineError } from '../../components/inline-error';
import { Skeleton } from '../../components/skeleton';
import type { Term } from '../../lib/types';
import { formatDate } from '../ledger/format';
import { AddTermDialog } from './add-term-dialog';
import { useTerms } from './api';
import { SetCurrentDialog } from './set-current-dialog';
import { StateDot } from './state-dot';

function termDates({ startsOn, endsOn }: Term): string {
  if (!startsOn && !endsOn) return 'No dates';
  return `${startsOn ? formatDate(startsOn) : '?'} – ${endsOn ? formatDate(endsOn) : '?'}`;
}

function TermList({ onSetCurrent }: { onSetCurrent: (term: Term) => void }) {
  const terms = useTerms();

  if (!terms.data) {
    if (terms.isError) {
      return <InlineError what="Terms failed to load" onRetry={() => void terms.refetch()} />;
    }
    return (
      <div className="rounded-2xl border border-line bg-surface px-4 shadow-card">
        {[0, 1, 2].map((row) => (
          <Skeleton key={row} shape="row" className="last:border-b-0" />
        ))}
      </div>
    );
  }

  if (terms.data.length === 0) return <EmptyState message="No terms yet." />;

  return (
    <ul
      aria-label="Terms"
      className="overflow-hidden rounded-2xl border border-line bg-surface shadow-card"
    >
      {terms.data.map((term) => (
        <li
          key={term.id}
          className="flex min-h-14 flex-wrap items-center gap-x-4 gap-y-2 border-b border-line px-4 py-2 last:border-b-0"
        >
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-sm">{term.label}</span>
            <span className="font-mono text-sm text-ink/70 tabular-nums">{termDates(term)}</span>
          </div>
          {term.isCurrent ? (
            <StateDot label="Current" tone="active" />
          ) : (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => onSetCurrent(term)}
              aria-label={`Set ${term.label} as current`}
            >
              Set current
            </Button>
          )}
        </li>
      ))}
    </ul>
  );
}

export function TermsTab() {
  const [adding, setAdding] = useState(false);
  const [confirming, setConfirming] = useState<Term | null>(null);

  return (
    <div className="flex flex-col gap-4">
      <Button onClick={() => setAdding(true)} className="self-end">
        Add term
      </Button>
      <TermList onSetCurrent={setConfirming} />
      {adding && <AddTermDialog onClose={() => setAdding(false)} />}
      {confirming && <SetCurrentDialog term={confirming} onClose={() => setConfirming(null)} />}
    </div>
  );
}
