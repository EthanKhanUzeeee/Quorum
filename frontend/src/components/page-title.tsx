import { createElement, useContext, type ComponentProps, type ReactNode } from 'react';
import { SectionContext } from '../lib/section';

/**
 * An h1, h2 or h3 on a page of its own. Stacked sections share one page, which has its own h1, so
 * there everything sits one level lower.
 */
export function Heading({ level, ...props }: { level: 1 | 2 | 3 } & ComponentProps<'h2'>) {
  const stacked = useContext(SectionContext) !== null;
  return createElement(`h${stacked ? level + 1 : level}`, props);
}

export function PageTitle({ children }: { children: ReactNode }) {
  // On phones the top bar already shows the title.
  return (
    <Heading
      level={1}
      className="font-display text-[32px] font-bold tracking-[-0.03em] text-navy max-md:sr-only"
    >
      {children}
    </Heading>
  );
}
