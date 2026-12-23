import type { ReactNode } from 'react';
import { QuorumLogo } from '../components/quorum-logo';
import { Skeleton } from '../components/skeleton';

/** Full-screen state shown while we do not yet know who is signed in. */
export function Splash({ children }: { children?: ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 p-4">
      <h1>
        <QuorumLogo variant="full" size={48} />
      </h1>
      {children ?? <Skeleton shape="card" className="w-full max-w-sm" />}
    </main>
  );
}
