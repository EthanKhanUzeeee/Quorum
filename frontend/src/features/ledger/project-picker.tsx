import { useEffect, useState } from 'react';
import { InlineError } from '../../components/inline-error';
import { SearchInput } from '../../components/search-input';
import { Select } from '../../components/select';
import { useProjectOptions, useTerms } from './api';

const DEBOUNCE_MS = 300;

export type PickedProject = { id: string; title: string };

export type ProjectPickerProps = {
  value: PickedProject | null;
  onChange: (project: PickedProject | null) => void;
  error?: string;
};

/** Optional link to one of the current term's projects. */
export function ProjectPicker({ value, onChange, error }: ProjectPickerProps) {
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const terms = useTerms();
  const termId = terms.data?.find((term) => term.isCurrent)?.id;
  const projects = useProjectOptions(termId, q);

  useEffect(() => {
    const timer = setTimeout(() => setQ(text), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [text]);

  const found = (projects.data?.items ?? []).map((p) => ({ id: String(p.id), title: p.title }));
  // The chosen project stays listed even when a later search no longer matches it.
  const listed = value && !found.some((p) => p.id === value.id) ? [value, ...found] : found;

  if (terms.data && termId === undefined) {
    return <p className="text-sm text-ink/70">No current term, so no project can be picked.</p>;
  }

  return (
    <div className="flex flex-col gap-2">
      <SearchInput
        label="Search projects"
        value={text}
        onChange={(event) => setText(event.target.value)}
        // Enter in a search box must not post the entry.
        onKeyDown={(event) => {
          if (event.key === 'Enter') event.preventDefault();
        }}
      />
      <Select
        label="Project (optional)"
        error={error}
        value={value?.id ?? ''}
        options={[
          { value: '', label: 'No project' },
          ...listed.map((p) => ({ value: p.id, label: p.title })),
        ]}
        onChange={(event) => onChange(listed.find((p) => p.id === event.target.value) ?? null)}
      />
      {(terms.isError || projects.isError) && (
        <InlineError
          what="Projects failed to load"
          onRetry={() => void (terms.isError ? terms.refetch() : projects.refetch())}
        />
      )}
    </div>
  );
}
