import { cx, monoLabel } from '../../components/styles';

/** Same look as StatusDot, which only knows project and audit statuses. */
export function StateDot({ label, tone }: { label: string; tone: 'active' | 'off' }) {
  return (
    <span className={cx('inline-flex items-center gap-2 text-ink/70', monoLabel)}>
      <span
        aria-hidden
        data-tone={tone}
        className={cx('h-2 w-2 rounded-full', tone === 'active' ? 'bg-blue' : 'bg-ink/50')}
      />
      {label}
    </span>
  );
}
