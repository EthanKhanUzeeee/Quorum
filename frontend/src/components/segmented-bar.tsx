import { cx } from './styles';

export type SegmentedBarProps = {
  done: number;
  waiting?: number;
  total: number;
  className?: string;
};

export function SegmentedBar({ done, waiting = 0, total, className }: SegmentedBarProps) {
  const doneShare = Math.min(Math.max(done, 0), total);
  const waitingShare = Math.min(Math.max(waiting, 0), total - doneShare);
  const width = (share: number) => `${total > 0 ? (share / total) * 100 : 0}%`;
  return (
    <div
      role="img"
      aria-label={`${doneShare} of ${total} done, ${waitingShare} waiting`}
      className={cx('flex h-2 overflow-hidden rounded-full bg-line', className)}
    >
      <span data-segment="done" className="bg-blue" style={{ width: width(doneShare) }} />
      <span data-segment="waiting" className="bg-wait" style={{ width: width(waitingShare) }} />
    </div>
  );
}
