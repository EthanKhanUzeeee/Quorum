import { useSearchParams } from 'react-router';
import { InlineError } from '../components/inline-error';
import { Select } from '../components/select';
import { ComplianceBoard } from '../features/compliance/compliance-board';
import { useTerms } from '../features/ledger/api';

export function CompliancePage() {
  // The choice lives in the URL so that coming back from a project keeps it.
  const [params, setParams] = useSearchParams();
  const terms = useTerms();
  const termId = params.get('termId') ?? '';
  const current = terms.data?.find((term) => term.isCurrent);
  const shown = termId || (current ? String(current.id) : '');

  const options = (terms.data ?? []).map((term) => ({ value: String(term.id), label: term.label }));
  if (!shown) {
    options.unshift({ value: '', label: terms.isPending ? 'Loading terms' : 'No current term' });
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        {/* On phones the top bar already shows the title. */}
        <h1 className="font-display text-[32px] font-bold tracking-[-0.03em] text-navy max-md:sr-only">
          Compliance
        </h1>
        <Select
          label="Term"
          className="w-full md:w-64"
          options={options}
          value={shown}
          onChange={(event) => setParams({ termId: event.target.value }, { replace: true })}
        />
      </div>
      {terms.isError && (
        <InlineError what="Terms failed to load" onRetry={() => void terms.refetch()} />
      )}
      <ComplianceBoard termId={termId} />
    </div>
  );
}
