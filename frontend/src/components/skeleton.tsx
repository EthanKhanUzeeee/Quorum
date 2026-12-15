import { cx } from './styles';

const bar = 'rounded-full bg-line';

export function Skeleton({ shape, className }: { shape: 'card' | 'row'; className?: string }) {
  return (
    <div
      role="status"
      aria-label="Loading"
      className={cx(
        'animate-pulse motion-reduce:animate-none',
        shape === 'card'
          ? 'flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4 shadow-card md:p-6'
          : 'flex h-14 items-center gap-4 border-b border-line',
        className,
      )}
    >
      {shape === 'card' ? (
        <>
          <div className={cx(bar, 'h-3 w-1/3')} />
          <div className={cx(bar, 'h-8 w-2/3')} />
          <div className={cx(bar, 'h-3 w-1/2')} />
        </>
      ) : (
        <>
          <div className={cx(bar, 'h-3 w-12')} />
          <div className={cx(bar, 'h-3 flex-1')} />
          <div className={cx(bar, 'h-3 w-16')} />
        </>
      )}
    </div>
  );
}
