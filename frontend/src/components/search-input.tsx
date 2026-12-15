import { Search } from 'lucide-react';
import type { ComponentProps } from 'react';
import { cx, fieldControl } from './styles';

export type SearchInputProps = Omit<ComponentProps<'input'>, 'type'> & { label: string };

export function SearchInput({ label, className, ...props }: SearchInputProps) {
  return (
    <div className={cx('relative', className)}>
      <input
        type="search"
        aria-label={label}
        placeholder={label}
        className={cx(fieldControl, 'peer h-11 cursor-text pl-12')}
        {...props}
      />
      <Search
        aria-hidden
        size={20}
        strokeWidth={1.5}
        className="pointer-events-none absolute top-3 left-4 text-ink/50 peer-disabled:opacity-40"
      />
    </div>
  );
}
