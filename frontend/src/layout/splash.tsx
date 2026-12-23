import type { ReactNode } from 'react';
import { Skeleton } from '../components/skeleton';

/** Full-screen state shown while we do not yet know who is signed in. */
export function Splash({ children }: { children?: ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 p-4">
      <h1 className="font-display text-[32px] font-bold tracking-[-0.03em] text-navy">
        OpenQuorum
      </h1>
      {children ?? <Skeleton shape="card" className="w-full max-w-sm" />}
    </main>
  );
}
