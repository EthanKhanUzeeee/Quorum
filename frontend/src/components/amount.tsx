import { signedPeso, type EntryType } from '../lib/money';
import { cx } from './styles';

export type AmountProps = {
  entryType: EntryType;
  centavos: number;
  className?: string;
};

export function Amount({ entryType, centavos, className }: AmountProps) {
  return (
    <span
      className={cx(
        'block text-right font-mono tabular-nums whitespace-nowrap',
        entryType === 'addition' ? 'text-add' : 'text-deduct',
        className,
      )}
    >
      {signedPeso(entryType, centavos)}
    </span>
  );
}
