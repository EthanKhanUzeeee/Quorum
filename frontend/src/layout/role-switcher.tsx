import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { InlineError } from '../components/inline-error';
import { cx, fieldControl, monoLabel } from '../components/styles';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import type { Role, User } from '../lib/types';

const choices: { value: Role; label: string }[] = [
  { value: 'member', label: 'Member' },
  { value: 'treasurer', label: 'Treasurer' },
  { value: 'officer', label: 'Officer' },
  { value: 'admin', label: 'Admin' },
];

/** The highest role the user holds; admin also carries officer, so it wins. */
function currentRole(user: User): Role {
  for (const role of ['admin', 'treasurer', 'officer'] as const) {
    if (user.roles.includes(role)) return role;
  }
  return 'member';
}

type Props = {
  /** Where the error hangs: under the bar (compact) or in the flow (inside the sheet). */
  compact?: boolean;
  className?: string;
};

/** For testing each role on the live site. Shown only to emails the server lists. */
export function RoleSwitcher({ compact, className }: Props) {
  const { user, setUser } = useAuth();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  if (!user?.canSwitchRole) return null;
  const current = currentRole(user);

  async function choose(role: Role) {
    if (role === current) return;
    setBusy(true);
    setFailed(false);
    try {
      const { user: updated } = await api.post<{ user: User }>('/auth/switch-role', { role });
      await setUser(updated);
      // Every page's data depends on the role, so none of the cache can be trusted.
      await queryClient.invalidateQueries();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={cx('flex shrink-0 items-center gap-2', compact && 'relative', className)}>
      <label className={cx(monoLabel, 'text-ink-2', compact && 'sr-only')} htmlFor="switch-role">
        Switch role
      </label>
      <select
        id="switch-role"
        value={current}
        disabled={busy}
        onChange={(event) => void choose(event.target.value as Role)}
        className={cx(fieldControl, 'h-11 w-auto min-w-36')}
      >
        {choices.map((choice) => (
          <option key={choice.value} value={choice.value}>
            {choice.label}
            {choice.value === current ? ' (current)' : ''}
          </option>
        ))}
      </select>
      {failed && (
        <InlineError
          what="Switch failed"
          className={cx(
            compact && 'absolute top-full right-0 rounded-xl border border-line bg-surface px-3',
          )}
        />
      )}
    </div>
  );
}
