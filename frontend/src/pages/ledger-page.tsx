import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useParams } from 'react-router';
import { Button } from '../components/button';
import { AddEntryDialog } from '../features/ledger/add-entry-dialog';
import { EntryDrawer } from '../features/ledger/entry-drawer';
import { LedgerFilters } from '../features/ledger/ledger-filters';
import { LedgerList } from '../features/ledger/ledger-list';
import { LedgerSummaryPanel } from '../features/ledger/ledger-summary';
import { useAuth } from '../lib/auth';
import { isTreasurer } from '../lib/permissions';

export function LedgerPage() {
  const { entryId } = useParams();
  const { user } = useAuth();
  const [adding, setAdding] = useState(false);
  const canAdd = user !== null && isTreasurer(user);
  // On phones the top bar already shows the title.
  const title = (
    <h1 className="font-display text-[32px] font-bold tracking-[-0.03em] text-navy max-md:sr-only">
      Ledger
    </h1>
  );
  return (
    <div className="flex flex-col gap-8">
      {canAdd ? (
        <div className="flex items-center justify-between gap-4 max-md:justify-end">
          {title}
          <Button onClick={() => setAdding(true)}>
            <Plus aria-hidden size={20} strokeWidth={1.5} />
            Add entry
          </Button>
        </div>
      ) : (
        title
      )}
      <LedgerSummaryPanel />
      <div className="flex flex-col gap-4">
        <LedgerFilters />
        <LedgerList selectedId={entryId ? Number(entryId) : null} />
      </div>
      <EntryDrawer entryId={entryId} />
      {canAdd && adding && <AddEntryDialog onClose={() => setAdding(false)} />}
    </div>
  );
}
