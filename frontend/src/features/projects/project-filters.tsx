import { useEffect, useRef, useState } from 'react';
import { Chip } from '../../components/chip';
import { PillTabs, type PillTab } from '../../components/pill-tabs';
import { SearchInput } from '../../components/search-input';
import { Select } from '../../components/select';
import type { Term } from '../../lib/types';
import { useProjectFilters, type StatusTab } from './filters';

const DEBOUNCE_MS = 300;

const statusTabs: PillTab<StatusTab>[] = [
  { id: 'all', label: 'All' },
  { id: 'in_progress', label: 'In progress' },
  { id: 'cleared', label: 'Cleared' },
  { id: 'cancelled', label: 'Cancelled' },
];

function DebouncedSearch({ value, onCommit }: { value: string; onCommit: (q: string) => void }) {
  const [text, setText] = useState(value);
  // Tells our own URL writes apart from outside ones (back button, nav link).
  const committed = useRef(value);
  const commitRef = useRef(onCommit);

  useEffect(() => {
    commitRef.current = onCommit;
  });

  useEffect(() => {
    if (value === committed.current) return;
    committed.current = value;
    setText(value);
  }, [value]);

  useEffect(() => {
    if (text === committed.current) return;
    const timer = setTimeout(() => {
      committed.current = text;
      commitRef.current(text);
    }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [text]);

  return (
    <SearchInput
      label="Search projects"
      value={text}
      onChange={(event) => setText(event.target.value)}
    />
  );
}

export type ProjectFiltersProps = {
  terms: Term[];
  /** The term being shown; empty string means every term. */
  termId: string;
};

export function ProjectFilters({ terms, termId }: ProjectFiltersProps) {
  const { filters, setFilter } = useProjectFilters();
  const termOptions = [
    { value: 'all', label: 'All terms' },
    ...terms.map((term) => ({ value: String(term.id), label: term.label })),
  ];

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-3 shadow-card">
      <PillTabs
        label="Project status"
        tabs={statusTabs}
        value={filters.status}
        onChange={(status) => setFilter('status', status)}
        // One segmented control: the tabs share a single track.
        className="gap-0! self-start rounded-full border border-line max-md:self-stretch max-md:[&>button]:grow max-md:[&>button]:px-2"
      />
      <div className="grid items-end gap-3 md:grid-cols-[minmax(0,1fr)_16rem_auto]">
        <DebouncedSearch value={filters.q} onCommit={(q) => setFilter('q', q)} />
        <Select
          label="Term"
          options={termOptions}
          value={termId || 'all'}
          onChange={(event) => setFilter('termId', event.target.value)}
        />
        <div className="flex h-11 items-center">
          <Chip selected={filters.mine} onClick={() => setFilter('mine', filters.mine ? '' : '1')}>
            Mine
          </Chip>
        </div>
      </div>
    </div>
  );
}
