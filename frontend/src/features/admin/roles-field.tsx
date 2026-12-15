import { useId } from 'react';
import { monoLabel, cx } from '../../components/styles';
import type { Role } from '../../lib/types';
import { Checkbox } from './checkbox';
import { allRoles, roleLabels } from './form';

export type RolesFieldProps = {
  value: Role[];
  onChange: (roles: Role[]) => void;
  error?: string;
};

export function RolesField({ value, onChange, error }: RolesFieldProps) {
  const errorId = useId();
  return (
    <fieldset aria-describedby={error ? errorId : undefined}>
      <legend className={cx(monoLabel, 'text-ink/60')}>Roles</legend>
      <div className="grid grid-cols-2 gap-x-4">
        {allRoles.map((role) => (
          <Checkbox
            key={role}
            label={roleLabels[role]}
            checked={value.includes(role)}
            onChange={(event) =>
              onChange(
                allRoles.filter((other) =>
                  other === role ? event.target.checked : value.includes(other),
                ),
              )
            }
          />
        ))}
      </div>
      {error && (
        <span id={errorId} className="text-sm text-wait">
          {error}
        </span>
      )}
    </fieldset>
  );
}
