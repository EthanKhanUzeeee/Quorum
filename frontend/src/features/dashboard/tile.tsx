import type { ReactNode } from 'react';
import { Card } from '../../components/card';
import { cx, monoLabel } from '../../components/styles';

/** A dashboard card with its caption as the heading, so each tile is a named region. */
export function Tile({
  title,
  className,
  children,
}: {
  title: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Card role="region" aria-label={title} className={cx('flex min-w-0 flex-col gap-4', className)}>
      <h2 className={cx(monoLabel, 'text-ink/60')}>{title}</h2>
      {children}
    </Card>
  );
}
