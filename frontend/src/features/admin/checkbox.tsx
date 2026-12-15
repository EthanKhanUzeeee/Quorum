import type { ComponentProps } from 'react';
import { cx, interactive } from '../../components/styles';

export type CheckboxProps = Omit<ComponentProps<'input'>, 'type'> & { label: string };

export function Checkbox({ label, ...props }: CheckboxProps) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 text-base">
      <input type="checkbox" className={cx('h-5 w-5 accent-blue', interactive)} {...props} />
      {label}
    </label>
  );
}
