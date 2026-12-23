import { cx, monoLabel } from './styles';

const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** `date` is the API's YYYY-MM-DD; it is split by hand so time zones cannot shift the day. */
export function DateBlock({ date, className }: { date: string | null; className?: string }) {
  const [, month, day] = date?.split('-') ?? [];
  const content = (
    <>
      <span className={cx(monoLabel, 'text-ink-3')}>{months[Number(month) - 1] ?? 'Date'}</span>
      <span className="font-display text-[32px] leading-none font-bold tracking-[-0.03em]">
        {day ?? '--'}
      </span>
    </>
  );
  const classes = cx('inline-flex w-12 shrink-0 flex-col items-center gap-1', className);
  return date ? (
    <time dateTime={date} className={classes}>
      {content}
    </time>
  ) : (
    <span className={classes}>{content}</span>
  );
}
