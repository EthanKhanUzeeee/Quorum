import type { ReactNode } from 'react';
import { Card } from './card';
import { Label } from './label';
import { cx } from './styles';

export type StatTileProps = {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  className?: string;
};

export function StatTile({ label, value, sub, className }: StatTileProps) {
  return (
    <Card className={cx('flex flex-col gap-2', className)}>
      <Label>{label}</Label>
      <span className="font-display text-[32px] font-bold tracking-[-0.03em] break-words">
        {value}
      </span>
      {sub != null && <span className="text-sm text-ink-2">{sub}</span>}
    </Card>
  );
}
