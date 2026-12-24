import { LogOut } from 'lucide-react';
import { useState } from 'react';
import { cx, interactive, monoLabel } from '../components/styles';
import { useAuth } from '../lib/auth';

type Props = {
  className: string;
  /** For the top bar: the icon alone until there is room for the words. */
  compact?: boolean;
};

/** Text color comes from the parent, so it works in the top bar and the white sheet. */
export function SignOutButton({ className, compact }: Props) {
  const { signOut } = useAuth();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function handleClick() {
    setBusy(true);
    setFailed(false);
    try {
      await signOut();
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        disabled={busy}
        title={compact ? 'Sign out' : undefined}
        onClick={() => void handleClick()}
        className={cx(
          'flex h-11 items-center gap-3 rounded-xl',
          compact ? 'min-w-11 shrink-0 justify-center px-2' : 'w-full px-4',
          interactive,
          className,
        )}
      >
        <LogOut aria-hidden size={24} strokeWidth={1.5} />
        <span className={compact ? 'sr-only text-sm xl:not-sr-only' : undefined}>Sign out</span>
      </button>
      {failed && (
        <p
          role="alert"
          className={cx(
            'flex items-center gap-2 px-4',
            // The bar has no room for it, so it hangs below.
            compact && 'absolute top-full right-4 h-11 rounded-xl border border-line bg-surface',
          )}
        >
          <span aria-hidden className="h-2 w-2 rounded-full bg-wait" />
          <span className={monoLabel}>Sign out failed · try again</span>
        </p>
      )}
    </>
  );
}
