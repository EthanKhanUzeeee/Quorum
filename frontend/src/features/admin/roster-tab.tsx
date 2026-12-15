import { useEffect, useState } from 'react';
import { Button } from '../../components/button';
import { Chip } from '../../components/chip';
import { EmptyState } from '../../components/empty-state';
import { InlineError } from '../../components/inline-error';
import { SearchInput } from '../../components/search-input';
import { Select } from '../../components/select';
import { Skeleton } from '../../components/skeleton';
import type { Role, User } from '../../lib/types';
import { AddPersonDialog } from './add-person-dialog';
import { useUsers, type ActiveFilter, type RosterFilters } from './api';
import { EditPersonDialog } from './edit-person-dialog';
import { allRoles, roleLabels } from './form';
import { StateDot } from './state-dot';

const DEBOUNCE_MS = 300;

const roleOptions = [
  { value: '', label: 'All roles' },
  ...allRoles.map((role) => ({ value: role, label: roleLabels[role] })),
];

const activeOptions = [
  { value: 'all', label: 'Active and inactive' },
  { value: 'true', label: 'Active' },
  { value: 'false', label: 'Inactive' },
];

function lastLogin(iso: string | null): string {
  if (!iso) return 'Never';
  return new Date(iso).toLocaleDateString('en-PH', { dateStyle: 'medium' });
}

function PersonRow({ person, onEdit }: { person: User; onEdit: () => void }) {
  const label = person.name || person.email;
  return (
    <li className="flex min-h-14 flex-wrap items-center gap-x-4 gap-y-2 border-b border-line px-4 py-2 last:border-b-0 xl:grid xl:grid-cols-[minmax(0,1fr)_16rem_8rem_6rem_auto]">
      <div className="flex w-full min-w-0 flex-col">
        <span className="truncate text-sm">{person.name || 'No name yet'}</span>
        <span className="truncate font-mono text-sm text-ink/70">{person.email}</span>
      </div>
      <div className="flex flex-wrap gap-1">
        {person.roles.map((role) => (
          <Chip key={role}>{roleLabels[role]}</Chip>
        ))}
      </div>
      <span className="font-mono text-xs text-ink/70 tabular-nums">
        <span className="xl:sr-only">Last login </span>
        {lastLogin(person.lastLoginAt)}
      </span>
      <StateDot
        label={person.active ? 'Active' : 'Inactive'}
        tone={person.active ? 'active' : 'off'}
      />
      <Button
        variant="secondary"
        size="sm"
        onClick={onEdit}
        aria-label={`Edit ${label}`}
        className="ml-auto"
      >
        Edit
      </Button>
    </li>
  );
}

function RosterList({
  filters,
  onEdit,
}: {
  filters: RosterFilters;
  onEdit: (person: User) => void;
}) {
  const query = useUsers(filters);

  if (!query.data) {
    if (query.isError) {
      return <InlineError what="Roster failed to load" onRetry={() => void query.refetch()} />;
    }
    return (
      <div className="rounded-2xl border border-line bg-surface px-4 shadow-card">
        {[0, 1, 2, 3, 4].map((row) => (
          <Skeleton key={row} shape="row" className="last:border-b-0" />
        ))}
      </div>
    );
  }

  const people = query.data.pages.flatMap((page) => page.items);
  if (people.length === 0) {
    return <EmptyState message="No people match these filters." />;
  }

  return (
    <div className="flex flex-col items-center gap-4">
      <ul
        aria-label="Roster"
        className="w-full overflow-hidden rounded-2xl border border-line bg-surface shadow-card"
      >
        {people.map((person) => (
          <PersonRow key={person.id} person={person} onEdit={() => onEdit(person)} />
        ))}
      </ul>
      {query.isError && (
        <InlineError
          what="Roster failed to load"
          onRetry={() =>
            void (query.isFetchNextPageError ? query.fetchNextPage() : query.refetch())
          }
        />
      )}
      {query.hasNextPage && !query.isError && (
        <Button
          variant="secondary"
          busy={query.isFetchingNextPage}
          onClick={() => void query.fetchNextPage()}
        >
          Load more
        </Button>
      )}
    </div>
  );
}

export function RosterTab() {
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const [role, setRole] = useState<Role | ''>('');
  const [active, setActive] = useState<ActiveFilter>('all');
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setQ(text), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [text]);

  return (
    <div className="flex flex-col gap-4">
      <div className="grid items-end gap-3 md:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_12rem_14rem_auto]">
        <SearchInput
          label="Search people"
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        <Select
          label="Role"
          options={roleOptions}
          value={role}
          onChange={(event) => setRole(event.target.value as Role | '')}
        />
        <Select
          label="Status"
          options={activeOptions}
          value={active}
          onChange={(event) => setActive(event.target.value as ActiveFilter)}
        />
        <Button onClick={() => setAdding(true)}>Add person</Button>
      </div>
      <RosterList filters={{ q, role, active }} onEdit={setEditing} />
      {adding && <AddPersonDialog onClose={() => setAdding(false)} />}
      {editing && <EditPersonDialog person={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}
