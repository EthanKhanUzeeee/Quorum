import type { ComponentProps } from 'react';
import { Field } from './field';
import { cx, fieldControl } from './styles';

export type TextFieldProps = ComponentProps<'input'> & { label: string; error?: string };

export function TextField({ label, error, id, className, ...props }: TextFieldProps) {
  return (
    <Field label={label} error={error} id={id} className={className}>
      {(control) => (
        <input className={cx(fieldControl, 'h-11 cursor-text')} {...control} {...props} />
      )}
    </Field>
  );
}
