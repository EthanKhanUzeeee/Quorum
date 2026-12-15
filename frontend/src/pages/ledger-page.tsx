import { useParams } from 'react-router';
import { EntryDrawer } from '../features/ledger/entry-drawer';
import { LedgerFilters } from '../features/ledger/ledger-filters';
import { LedgerList } from '../features/ledger/ledger-list';
import { LedgerSummaryPanel } from '../features/ledger/ledger-summary';

export function LedgerPage() {
  const { entryId } = useParams();
  return (
    <div className="flex flex-col gap-8">
      {/* On phones the top bar already shows the title. */}
      <h1 className="text-[32px] font-bold tracking-[-0.03em] text-navy max-md:sr-only">Ledger</h1>
      <LedgerSummaryPanel />
      <div className="flex flex-col gap-4">
        <LedgerFilters />
        <LedgerList selectedId={entryId ? Number(entryId) : null} />
      </div>
      <EntryDrawer entryId={entryId} />
    </div>
  );
}
