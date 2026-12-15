import { useEffect, useRef, useState } from 'react';
import { InlineError } from '../../components/inline-error';
import { PillTabs, type PillTab } from '../../components/pill-tabs';
import { SearchInput } from '../../components/search-input';
import { Select } from '../../components/select';
import { useTerms } from './api';
import { useLedgerFilters, type TypeFilter } from './filters';
import { categoryLabels } from './format';

const DEBOUNCE_MS = 300;

const typeTabs: PillTab<TypeFilter>[] = [
  { id: 'all', label: 'All' },
  { id: 'addition', label: 'Additions' },
  { id: 'deduction', label: 'Deductions' },
];

const categoryOptions = [
  { value: '', label: 'All categories' },
  ...Object.entries(categoryLabels).map(([value, label]) => ({ value, label })),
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
      label="Search entries"
      value={text}
      onChange={(event) => setText(event.target.value)}
    />
  );
}

export function LedgerFilters() {
  const { filters, setFilter } = useLedgerFilters();
  const terms = useTerms();
  const termOptions = [
    { value: '', label: 'All terms' },
    ...(terms.data ?? []).map((term) => ({ value: String(term.id), label: term.label })),
  ];

  return (
    <div className="flex flex-col gap-3">
      <div className="grid items-center gap-3 lg:grid-cols-[minmax(0,1fr)_auto]">
        <DebouncedSearch value={filters.q} onCommit={(q) => setFilter('q', q)} />
        <PillTabs
          label="Entry type"
          tabs={typeTabs}
          value={filters.type}
          onChange={(type) => setFilter('type', type)}
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Select
          label="Category"
          options={categoryOptions}
          value={filters.category}
          onChange={(event) => setFilter('category', event.target.value)}
        />
        <Select
          label="Term"
          options={termOptions}
          value={filters.termId}
          onChange={(event) => setFilter('termId', event.target.value)}
        />
      </div>
      {terms.isError && (
        <InlineError what="Terms failed to load" onRetry={() => void terms.refetch()} />
      )}
    </div>
  );
}
