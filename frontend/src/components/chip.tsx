import type { ReactNode } from 'react';
import { cx, interactive, tapArea } from './styles';

export type ChipProps = {
  children: ReactNode;
  /** A chip with a click handler is a toggle button; without one it is a plain tag. */
  onClick?: () => void;
  selected?: boolean;
  disabled?: boolean;
  className?: string;
};

const shape = 'inline-flex h-8 items-center gap-1 rounded-full px-3 text-sm whitespace-nowrap';

export function Chip({ children, onClick, selected = false, disabled, className }: ChipProps) {
  if (!onClick) {
    return <span className={cx(shape, 'bg-ice text-ink', className)}>{children}</span>;
  }
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={selected}
      className={cx(
        shape,
        'border text-ink',
        selected ? 'border-active-border bg-ice' : 'border-line bg-surface enabled:hover:bg-ice',
        interactive,
        tapArea,
        className,
      )}
    >
      {children}
    </button>
  );
}
