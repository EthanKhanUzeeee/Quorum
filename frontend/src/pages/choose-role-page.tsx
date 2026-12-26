import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Navigate, useLocation, useNavigate, type Location } from 'react-router';
import { Button } from '../components/button';
import { Card } from '../components/card';
import { InlineError } from '../components/inline-error';
import { QuorumLogo } from '../components/quorum-logo';
import { cx, monoLabel } from '../components/styles';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { currentRole, twoLineButton } from '../lib/roles';
import type { Role, User } from '../lib/types';

// "Project head" is not a role: heads come from project assignments, so it enters as a member.
const choices: { label: string; role: Role; detail: string }[] = [
  { label: 'Member', role: 'member', detail: 'Everyone in the org · reads everything' },
  { label: 'Project head', role: 'member', detail: 'Runs the projects an officer assigns them' },
  { label: 'Treasurer', role: 'treasurer', detail: 'Records money and audits documents' },
  { label: 'Officer', role: 'officer', detail: 'Runs every project' },
  { label: 'Admin', role: 'admin', detail: 'Manages people and terms' },
];

type Choice = (typeof choices)[number];

export function ChooseRolePage() {
  const { user, setUser } = useAuth();
  const queryClient = useQueryClient();
  const location = useLocation();
  const navigate = useNavigate();
  const enter = useMutation({
    mutationFn: ({ role }: Choice) => api.post<{ user: User }>('/auth/switch-role', { role }),
    onSuccess: async ({ user: updated }, { label }) => {
      await setUser(updated);
      // Every page's data depends on the role, so none of the cache can be trusted.
      await queryClient.invalidateQueries();
      const from = (location.state as { from?: Location } | null)?.from;
      // A project head starts on the dashboard, where "My projects" lists their projects.
      const target = label === 'Project head' || from?.pathname === '/choose-role' ? null : from;
      await navigate(target ?? '/', { replace: true });
    },
  });

  if (!user?.canSwitchRole) return <Navigate to="/" replace />;
  const current = currentRole(user);
  // Stays busy after success until the next page replaces this one.
  const busy = enter.isPending || enter.isSuccess;

  return (
    <main className="flex min-h-dvh items-center justify-center p-4">
      <Card className="flex w-full max-w-sm flex-col items-center gap-4 text-center">
        <QuorumLogo variant="mark" size={96} />
        <h1 className="font-display text-[32px] font-bold tracking-[-0.03em] text-navy">
          Choose how to enter
        </h1>
        <p className="text-sm text-ink-2">
          Pick a role to see Quorum the way that person does. You can switch later from the top bar.
        </p>
        <div className="flex w-full flex-col gap-2">
          {choices.map((choice) => {
            const id = `choose-${choice.label.replace(' ', '-').toLowerCase()}`;
            const isCurrent = choice.label !== 'Project head' && choice.role === current;
            return (
              <Button
                key={choice.label}
                variant="secondary"
                aria-label={`Enter as ${choice.label}`}
                aria-describedby={isCurrent ? `${id} ${id}-current` : id}
                className={twoLineButton}
                disabled={busy}
                onClick={() => enter.mutate(choice)}
              >
                <span>{choice.label}</span>
                <span id={id} className="text-sm font-normal text-ink-3">
                  {choice.detail}
                </span>
                {isCurrent && (
                  <span id={`${id}-current`} className={cx(monoLabel, 'text-ink-3')}>
                    Current
                  </span>
                )}
              </Button>
            );
          })}
        </div>
        {busy && (
          <p role="status" className={cx(monoLabel, 'text-ink-3')}>
            Entering
          </p>
        )}
        {enter.isError && <InlineError what="Could not switch role" />}
      </Card>
    </main>
  );
}
