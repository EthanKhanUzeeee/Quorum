import { useId, useState, type KeyboardEvent } from 'react';
import { Field } from '../../components/field';
import { cx, fieldControl } from '../../components/styles';
import type { UserRef } from '../../lib/types';

export type UserPickerProps = {
  label: string;
  users: UserRef[];
  value: number | null;
  onChange: (id: number | null) => void;
  error?: string;
};

/** A searchable person picker: type a name or email, then choose from the matches. */
export function UserPicker({ label, users, value, onChange, error }: UserPickerProps) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const listId = useId();
  const selected = users.find((user) => user.id === value);
  const needle = query.trim().toLowerCase();
  const matches = users.filter((user) =>
    `${user.name} ${user.email}`.toLowerCase().includes(needle),
  );

  function choose(user: UserRef) {
    onChange(user.id);
    setQuery('');
    setOpen(false);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setOpen(true);
      if (open && matches.length > 0) setActive((active + step + matches.length) % matches.length);
    } else if (event.key === 'Enter' && open) {
      // Enter picks the person instead of submitting the form.
      event.preventDefault();
      if (matches[active]) choose(matches[active]);
    } else if (event.key === 'Escape' && open) {
      // Closes the list only, not the dialog around it.
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
    }
  }

  return (
    <Field label={label} error={error}>
      {(control) => (
        <div className="flex flex-col gap-1">
          <input
            {...control}
            type="text"
            role="combobox"
            aria-expanded={open}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={
              open && matches[active] ? `${listId}-${matches[active].id}` : undefined
            }
            autoComplete="off"
            placeholder="Search by name or email"
            value={selected ? selected.name : query}
            onFocus={(event) => event.target.select()}
            onClick={() => setOpen(true)}
            onChange={(event) => {
              if (value !== null) onChange(null);
              setQuery(event.target.value);
              setActive(0);
              setOpen(true);
            }}
            onBlur={() => {
              setOpen(false);
              setQuery('');
            }}
            onKeyDown={handleKeyDown}
            className={cx(fieldControl, 'h-11 cursor-text')}
          />
          {/* In the flow rather than floating, so the scrolling dialog cannot clip it. */}
          <ul
            id={listId}
            role="listbox"
            aria-label={label}
            hidden={!open}
            className="max-h-48 overflow-y-auto rounded-xl border border-line bg-surface"
          >
            {matches.map((user, index) => (
              <li
                key={user.id}
                id={`${listId}-${user.id}`}
                role="option"
                aria-selected={user.id === value}
                // Keeps focus on the input, so the list is still there when the click lands.
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(user)}
                className={cx(
                  'flex min-h-11 cursor-pointer flex-col justify-center px-3 py-1 hover:bg-ice',
                  index === active && 'bg-ice',
                )}
              >
                <span className="text-sm">{user.name}</span>
                <span className="text-xs break-all text-ink/70">{user.email}</span>
              </li>
            ))}
            {matches.length === 0 && (
              <li role="presentation" className="px-3 py-3 text-sm text-ink/70">
                No match
              </li>
            )}
          </ul>
        </div>
      )}
    </Field>
  );
}
