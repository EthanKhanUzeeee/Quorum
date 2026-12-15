import type { ComponentProps } from 'react';
import { cx } from './styles';

export function Card({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      className={cx('rounded-2xl border border-line bg-surface p-4 shadow-card md:p-6', className)}
      {...props}
    />
  );
}
