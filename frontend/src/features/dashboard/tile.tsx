import type { ReactNode } from 'react';
import { Card } from '../../components/card';
import { cx, monoLabel } from '../../components/styles';
import { Heading } from '../../components/page-title';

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
      <Heading level={2} className={cx(monoLabel, 'text-ink-3')}>
        {title}
      </Heading>
      {children}
    </Card>
  );
}
