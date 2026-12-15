import type { LucideIcon } from 'lucide-react';
import type { ComponentProps } from 'react';
import { cx, interactive } from './styles';

export type IconButtonProps = Omit<ComponentProps<'button'>, 'children' | 'aria-label'> & {
  icon: LucideIcon;
  label: string;
  variant?: 'ghost' | 'secondary';
};

export function IconButton({
  icon: Icon,
  label,
  variant = 'ghost',
  type = 'button',
  className,
  ...props
}: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={cx(
        'inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-ink enabled:hover:bg-ice',
        variant === 'secondary' && 'border border-line bg-surface',
        interactive,
        className,
      )}
      {...props}
    >
      <Icon aria-hidden size={20} strokeWidth={1.5} />
    </button>
  );
}
