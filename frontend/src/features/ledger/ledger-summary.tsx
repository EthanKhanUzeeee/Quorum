import { Card } from '../../components/card';
import { InlineError } from '../../components/inline-error';
import { Label } from '../../components/label';
import { MoneyHero } from '../../components/money-hero';
import { Skeleton } from '../../components/skeleton';
import { StatTile } from '../../components/stat-tile';
import { formatPeso } from '../../lib/money';
import { useLedgerSummary } from './api';

export function LedgerSummaryPanel() {
  const { data, isError, refetch } = useLedgerSummary();

  if (!data) {
    return isError ? (
      <InlineError what="Balance failed to load" onRetry={() => void refetch()} />
    ) : (
      <Skeleton shape="card" />
    );
  }

  return (
    <section aria-label="Balance summary" className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_240px]">
      <Card className="flex flex-col justify-center gap-3">
        <Label>Balance</Label>
        <MoneyHero centavos={data.balanceCentavos} />
        <div aria-hidden className="h-1 w-12 rounded-full bg-blue" />
      </Card>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
        <StatTile label="Reserved" value={formatPeso(data.reservedCentavos)} />
        <StatTile
          label="Available"
          value={
            <span className={data.availableCentavos < 0 ? 'text-deduct' : undefined}>
              {formatPeso(data.availableCentavos)}
            </span>
          }
        />
      </div>
    </section>
  );
}
