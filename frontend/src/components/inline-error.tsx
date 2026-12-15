import { cx, interactive, monoLabel, tapArea } from './styles';

export type InlineErrorProps = {
  /** What failed, e.g. "Upload failed". Shown in capitals. */
  what: string;
  onRetry?: () => void;
  className?: string;
};

export function InlineError({ what, onRetry, className }: InlineErrorProps) {
  return (
    <div role="alert" className={cx('flex min-h-11 flex-wrap items-center gap-2', className)}>
      <span aria-hidden className="h-2 w-2 rounded-full bg-wait" />
      <span className={cx(monoLabel, 'text-wait')}>{what}</span>
      {onRetry && (
        <>
          <span aria-hidden className="text-ink/50">
            ·
          </span>
          <button
            type="button"
            onClick={onRetry}
            className={cx(
              'h-8 rounded-xl px-2 text-sm text-blue enabled:hover:bg-ice',
              interactive,
              tapArea,
            )}
          >
            Retry
          </button>
        </>
      )}
    </div>
  );
}
