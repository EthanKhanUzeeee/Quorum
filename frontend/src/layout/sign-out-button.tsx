import { LogOut } from 'lucide-react';
import { useState } from 'react';
import { cx, interactive, monoLabel } from '../components/styles';
import { useAuth } from '../lib/auth';

/** Text color comes from the parent, so it works on the navy sidebar and the white sheet. */
export function SignOutButton({ className }: { className: string }) {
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
        onClick={() => void handleClick()}
        className={cx(
          'flex h-11 w-full items-center gap-3 rounded-xl px-4',
          interactive,
          className,
        )}
      >
        <LogOut aria-hidden size={24} strokeWidth={1.5} />
        Sign out
      </button>
      {failed && (
        <p role="alert" className="flex items-center gap-2 px-4">
          <span aria-hidden className="h-2 w-2 rounded-full bg-wait" />
          <span className={monoLabel}>Sign out failed · try again</span>
        </p>
      )}
    </>
  );
}
