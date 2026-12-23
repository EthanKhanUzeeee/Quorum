import { formatPeso, splitPeso } from '../lib/money';
import { cx } from './styles';

export function MoneyHero({ centavos, className }: { centavos: number; className?: string }) {
  const { sign, whole, cents } = splitPeso(centavos);
  return (
    <p
      className={cx(
        'font-display text-purple text-[56px] leading-none font-bold tracking-[-0.03em] tabular-nums lg:text-[72px]',
        className,
      )}
    >
      <span className="sr-only">{formatPeso(centavos)}</span>
      <span aria-hidden className="flex flex-wrap">
        <span>
          {sign}₱{whole}
        </span>
        <span data-testid="money-cents" className="opacity-50">
          .{cents}
        </span>
      </span>
    </p>
  );
}
