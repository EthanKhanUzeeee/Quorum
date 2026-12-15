import type { ComponentProps } from 'react';
import { cx, monoLabel } from './styles';

export function Label({ className, htmlFor, ...props }: ComponentProps<'label'>) {
  const classes = cx(monoLabel, 'text-ink/60', className);
  // A <label> without a control is meaningless to assistive tech, so plain captions are spans.
  return htmlFor ? (
    <label htmlFor={htmlFor} className={classes} {...props} />
  ) : (
    <span className={classes} {...props} />
  );
}
