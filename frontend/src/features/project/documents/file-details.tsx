import { Lock } from 'lucide-react';
import { cx, interactive, monoLabel, tapArea } from '../../../components/styles';
import type { FileRef } from '../../../lib/types';

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** The server sends no file when the reader may not open it (Student Agreement Form). */
export function FileDetails({ file }: { file: FileRef | null }) {
  if (!file) return <p className={cx(monoLabel, 'text-ink/60')}>Officers and heads only</p>;
  return (
    <div className="flex items-center justify-between gap-3">
      <p className="min-w-0 text-sm break-all">
        {file.name}
        <span className="text-ink/50"> · {formatSize(file.sizeBytes)}</span>
      </p>
      <FileLink href={file.url} label="Open" context={file.name} />
    </div>
  );
}

export function FileLink({
  href,
  label,
  context,
}: {
  href: string;
  label: string;
  /** Read out after the label, so links with the same words can be told apart. */
  context: string;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className={cx(
        'inline-flex h-8 shrink-0 items-center rounded-xl px-2 text-sm text-blue hover:bg-ice',
        interactive,
        tapArea,
      )}
    >
      {label} <span className="sr-only">{context}</span>
    </a>
  );
}

export function LockedMark() {
  return (
    <span className={cx('inline-flex items-center gap-1 text-ink/70', monoLabel)}>
      <Lock aria-hidden size={20} strokeWidth={1.5} />
      Locked
    </span>
  );
}
