import { Upload } from 'lucide-react';
import { useRef, useState, type DragEvent } from 'react';
import { InlineError } from './inline-error';
import { cx, interactive } from './styles';

// Same limit and extensions as the backend upload check.
const MAX_BYTES = 10 * 1024 * 1024;
const EXTENSIONS = ['.pdf', '.xlsx', '.csv', '.jpg', '.jpeg', '.png'];

export type FileDropProps = {
  onFile: (file: File) => void;
  label?: string;
  disabled?: boolean;
  className?: string;
};

function rejection(file: File): string | null {
  const name = file.name.toLowerCase();
  if (!EXTENSIONS.some((extension) => name.endsWith(extension))) return 'Unsupported file type';
  if (file.size > MAX_BYTES) return 'File over 10 MB';
  return null;
}

export function FileDrop({ onFile, label = 'Upload file', disabled, className }: FileDropProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [over, setOver] = useState(false);

  function take(file: File | undefined) {
    if (!file || disabled) return;
    const problem = rejection(file);
    setError(problem);
    if (!problem) onFile(file);
  }

  const browse = () => inputRef.current?.click();

  function handleDrag(event: DragEvent) {
    // Without this the browser opens the dropped file instead of handing it over.
    event.preventDefault();
    setOver(!disabled);
  }

  return (
    <div className={cx('flex flex-col gap-2', className)}>
      <button
        type="button"
        disabled={disabled}
        onClick={browse}
        onDragEnter={handleDrag}
        onDragOver={handleDrag}
        onDragLeave={() => setOver(false)}
        onDrop={(event) => {
          event.preventDefault();
          setOver(false);
          take(event.dataTransfer.files[0]);
        }}
        className={cx(
          'flex w-full flex-col items-center gap-2 rounded-xl border border-dashed px-4 py-8 text-center enabled:hover:bg-ice',
          over ? 'border-blue bg-ice' : 'border-line bg-surface',
          interactive,
        )}
      >
        <Upload aria-hidden size={20} strokeWidth={1.5} />
        <span className="text-base font-semibold">{label}</span>
        <span className="text-sm text-ink/70">
          Click or drop · PDF, XLSX, CSV, JPG, PNG · 10 MB max
        </span>
      </button>
      <input
        ref={inputRef}
        type="file"
        hidden
        accept={EXTENSIONS.join(',')}
        disabled={disabled}
        onChange={(event) => {
          take(event.target.files?.[0]);
          // Lets the same file be picked again after a rejection or a failed upload.
          event.target.value = '';
        }}
      />
      {error && <InlineError what={error} onRetry={browse} />}
    </div>
  );
}
