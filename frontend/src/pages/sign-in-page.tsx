import { useMutation } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { Navigate, useLocation, type Location } from 'react-router';
import { Button } from '../components/button';
import { Card } from '../components/card';
import { InlineError } from '../components/inline-error';
import { QuorumLogo } from '../components/quorum-logo';
import { cx, monoLabel } from '../components/styles';
import { Splash } from '../layout/splash';
import { api, ApiError } from '../lib/api';
import { useAuth } from '../lib/auth';
import { loadGoogleIdentity } from '../lib/google-identity';
import { twoLineButton } from '../lib/roles';
import type { User } from '../lib/types';

// Fake people from sql/README.md; they exist only in a local database.
// "Project head" is not a role: Hana is a plain member set as the head of the sample projects.
const sampleUsers = [
  { role: 'Member', detail: 'Mia Member · reads everything', email: 'member.sample@my.xu.edu.ph' },
  {
    role: 'Project head',
    detail: 'Hana Head · edits their own projects',
    email: 'head.sample@my.xu.edu.ph',
  },
  {
    role: 'Treasurer',
    detail: 'Tess Treasurer · records money',
    email: 'treasurer.sample@my.xu.edu.ph',
  },
  {
    role: 'Officer',
    detail: 'Owen Officer · runs every project',
    email: 'officer.sample@my.xu.edu.ph',
  },
  { role: 'Admin', detail: 'Alex Admin · manages people', email: 'admin.sample@xu.edu.ph' },
];

type SignInRequest =
  | { path: '/auth/google'; body: { credential: string } }
  | { path: '/auth/dev-login'; body: { email: string } };

function errorCopy(error: Error): { label: string; hint?: string } {
  const code = error instanceof ApiError ? error.code : '';
  if (code === 'WRONG_DOMAIN') return { label: 'USE YOUR XU ACCOUNT' };
  // Google sign-in adds new people itself, so only turned-off accounts get this code.
  if (code === 'NOT_ON_ROSTER') return { label: 'ACCOUNT TURNED OFF', hint: 'Ask an admin' };
  return { label: 'SIGN-IN FAILED', hint: 'Try again' };
}

function SignInError({ error }: { error: Error }) {
  const { label, hint } = errorCopy(error);
  return (
    <p role="alert" className="flex flex-wrap items-center justify-center gap-2">
      <span aria-hidden className="h-2 w-2 rounded-full bg-wait" />
      <span className={cx(monoLabel, 'text-wait')}>{label}</span>
      {hint && (
        <>
          <span aria-hidden className="text-ink-3">
            ·
          </span>
          <span className="text-sm text-ink-2">{hint}</span>
        </>
      )}
    </p>
  );
}

function GoogleButton({
  clientId,
  onCredential,
}: {
  clientId: string;
  onCredential: (credential: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const callbackRef = useRef(onCredential);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    callbackRef.current = onCredential;
  });

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let cancelled = false;
    loadGoogleIdentity()
      .then((google) => {
        if (cancelled) return;
        google.initialize({
          client_id: clientId,
          callback: ({ credential }) => callbackRef.current(credential),
        });
        google.renderButton(container, {
          theme: 'outline',
          size: 'large',
          shape: 'rectangular',
          text: 'signin_with',
          // Google only accepts a pixel width, up to 400.
          width: Math.min(container.clientWidth || 320, 400),
        });
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
      container.replaceChildren();
    };
  }, [clientId, attempt]);

  return (
    <div className="flex w-full flex-col items-center gap-2">
      {/* Google draws its button in an iframe that turns solid white when the page is dark; a light color-scheme here keeps the strip around the button see-through. */}
      <div
        ref={containerRef}
        style={{ colorScheme: 'light' }}
        className="flex min-h-11 w-full items-center justify-center"
      />
      {failed && (
        <InlineError
          what="Google sign-in did not load"
          onRetry={() => {
            setFailed(false);
            setAttempt((count) => count + 1);
          }}
        />
      )}
    </div>
  );
}

export function SignInPage() {
  const { user, status, setUser } = useAuth();
  const location = useLocation();
  const signIn = useMutation({
    mutationFn: ({ path, body }: SignInRequest) => api.post<{ user: User }>(path, body),
    onSuccess: ({ user }) => setUser(user),
  });
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
  const devLogin = import.meta.env.VITE_DEV_LOGIN === 'true' && import.meta.env.DEV;

  if (status === 'loading') return <Splash />;
  if (status === 'signed-in') {
    const from = (location.state as { from?: Location } | null)?.from;
    // Not idle means this visit did the signing in (it is still pending while the user is stored).
    if (!signIn.isIdle && user?.canSwitchRole) {
      return <Navigate to="/choose-role" state={{ from }} replace />;
    }
    return <Navigate to={from ?? '/'} replace />;
  }

  return (
    <main className="flex min-h-dvh items-center justify-center p-4">
      <Card className="flex w-full max-w-sm flex-col items-center gap-4 text-center">
        <QuorumLogo variant="mark" size={96} />
        <h1 className="sr-only">Quorum</h1>
        <p className="font-display text-[32px] font-bold tracking-[-0.03em] text-navy">
          Every decision, on record.
        </p>
        <p className="text-sm text-ink-2">
          Budgets, documents and sign-offs, readable by every member.
        </p>
        <p className="text-base text-ink-2">Sign in with your XU Google account</p>
        {clientId ? (
          <GoogleButton
            clientId={clientId}
            onCredential={(credential) =>
              signIn.mutate({ path: '/auth/google', body: { credential } })
            }
          />
        ) : (
          <InlineError what="Google sign-in is not set up" />
        )}
        {signIn.isPending && (
          <p role="status" className={cx(monoLabel, 'text-ink-3')}>
            Signing in
          </p>
        )}
        {signIn.isError && <SignInError error={signIn.error} />}
        {devLogin && (
          <div className="flex w-full flex-col gap-2 border-t border-line pt-4">
            <h2 className={cx(monoLabel, 'text-ink-3')}>Test sign-in (this laptop only)</h2>
            {sampleUsers.map(({ role, detail, email }) => (
              <Button
                key={email}
                variant="secondary"
                aria-label={`Sign in as ${role}`}
                aria-describedby={`sample-${email}`}
                className={twoLineButton}
                disabled={signIn.isPending}
                onClick={() => signIn.mutate({ path: '/auth/dev-login', body: { email } })}
              >
                <span>{role}</span>
                <span id={`sample-${email}`} className="text-sm font-normal text-ink-3">
                  {detail}
                </span>
              </Button>
            ))}
          </div>
        )}
      </Card>
    </main>
  );
}
