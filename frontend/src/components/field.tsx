import { useId, type ReactNode } from 'react';
import { Label } from './label';
import { cx } from './styles';

type ControlProps = { id: string; 'aria-invalid'?: true; 'aria-describedby'?: string };

export type FieldProps = {
  label: string;
  error?: string;
  id?: string;
  className?: string;
  children: (control: ControlProps) => ReactNode;
};

/** Label and error wiring shared by the form controls. */
export function Field({ label, error, id, className, children }: FieldProps) {
  const generated = useId();
  const controlId = id ?? generated;
  const errorId = `${controlId}-error`;
  return (
    <div className={cx('flex flex-col gap-1', className)}>
      <Label htmlFor={controlId}>{label}</Label>
      {children({
        id: controlId,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': error ? errorId : undefined,
      })}
      {error && (
        <span id={errorId} className="text-sm text-wait">
          {error}
        </span>
      )}
    </div>
  );
}
