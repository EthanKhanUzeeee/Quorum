import { LoaderCircle } from 'lucide-react';
import type { ComponentProps } from 'react';
import { cx, interactive, tapArea } from './styles';

export type ButtonProps = ComponentProps<'button'> & {
  variant?: 'primary' | 'secondary' | 'ghost';
  size?: 'md' | 'sm';
  busy?: boolean;
};

const variants = {
  primary: 'bg-blue text-on-accent enabled:hover:bg-blue-strong',
  secondary: 'border border-line bg-surface text-ink enabled:hover:bg-ice',
  ghost: 'text-ink enabled:hover:bg-ice',
};

const sizes = {
  md: 'h-11 px-4 text-base font-semibold',
  sm: `h-8 px-3 text-sm ${tapArea}`,
};

export function Button({
  variant = 'primary',
  size = 'md',
  busy = false,
  disabled,
  type = 'button',
  className,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-xl whitespace-nowrap',
        interactive,
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    >
      {busy && (
        <LoaderCircle
          aria-hidden
          size={16}
          strokeWidth={1.5}
          className="animate-spin motion-reduce:animate-none"
        />
      )}
      {children}
    </button>
  );
}
