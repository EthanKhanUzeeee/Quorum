import { Label } from '../../components/label';
import { MoneyHero } from '../../components/money-hero';
import { cx } from '../../components/styles';
import { formatPeso } from '../../lib/money';
import type { LedgerSummary } from '../ledger/api';
import { Tile } from './tile';

function Figure({ label, centavos }: { label: string; centavos: number }) {
  return (
    <div className="flex flex-col gap-1">
      <Label>{label}</Label>
      <span
        className={cx(
          'font-mono text-xl font-semibold tabular-nums',
          centavos < 0 && 'text-deduct',
        )}
      >
        {formatPeso(centavos)}
      </span>
    </div>
  );
}

export function BalanceTile({
  summary,
  className,
}: {
  summary: LedgerSummary;
  className?: string;
}) {
  return (
    <Tile title="Balance" className={className}>
      <MoneyHero centavos={summary.balanceCentavos} />
      <div className="mt-auto flex flex-wrap gap-x-8 gap-y-3 border-t border-line pt-4">
        <Figure label="Reserved" centavos={summary.reservedCentavos} />
        <Figure label="Available" centavos={summary.availableCentavos} />
      </div>
    </Tile>
  );
}
