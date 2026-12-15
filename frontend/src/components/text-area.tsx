import type { ComponentProps } from 'react';
import { Field } from './field';
import { cx, fieldControl } from './styles';

export type TextAreaProps = ComponentProps<'textarea'> & { label: string; error?: string };

export function TextArea({ label, error, id, className, rows = 4, ...props }: TextAreaProps) {
  return (
    <Field label={label} error={error} id={id} className={className}>
      {(control) => (
        <textarea
          rows={rows}
          className={cx(fieldControl, 'cursor-text py-2')}
          {...control}
          {...props}
        />
      )}
    </Field>
  );
}
