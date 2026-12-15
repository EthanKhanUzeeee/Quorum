import { ChevronDown } from 'lucide-react';
import type { ComponentProps } from 'react';
import { Field } from './field';
import { cx, fieldControl } from './styles';

export type SelectProps = Omit<ComponentProps<'select'>, 'children'> & {
  label: string;
  options: { value: string; label: string }[];
  error?: string;
};

export function Select({ label, options, error, id, className, ...props }: SelectProps) {
  return (
    <Field label={label} error={error} id={id} className={className}>
      {(control) => (
        <div className="relative">
          <select
            className={cx(fieldControl, 'peer h-11 appearance-none pr-12')}
            {...control}
            {...props}
          >
            {options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <ChevronDown
            aria-hidden
            size={20}
            strokeWidth={1.5}
            className="pointer-events-none absolute top-3 right-4 text-ink/50 peer-disabled:opacity-40"
          />
        </div>
      )}
    </Field>
  );
}
