import { Button } from './button';

export type EmptyStateProps = {
  message: string;
  /** Leave both out for read-only users: actions they cannot use are hidden, not disabled. */
  actionLabel?: string;
  onAction?: () => void;
};

export function EmptyState({ message, actionLabel, onAction }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-4 px-4 py-12 text-center">
      <svg
        aria-hidden
        width="96"
        height="64"
        viewBox="0 0 96 64"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        className="text-ink/50"
      >
        <rect x="4" y="20" width="32" height="32" rx="4" />
        <circle cx="54" cy="24" r="16" />
        <path d="M60 56 76 28l16 28Z" strokeLinejoin="round" />
      </svg>
      <p className="text-base text-ink/70">{message}</p>
      {actionLabel && onAction && <Button onClick={onAction}>{actionLabel}</Button>}
    </div>
  );
}
