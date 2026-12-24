import { InlineError } from '../components/inline-error';
import { PageTitle } from '../components/page-title';
import { Select } from '../components/select';
import { ComplianceBoard } from '../features/compliance/compliance-board';
import { useTerms } from '../features/ledger/api';
import { useSectionSearchParams } from '../lib/section';

export function CompliancePage() {
  // The choice lives in the URL so that coming back from a project keeps it.
  const [params, replaceParams] = useSectionSearchParams();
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
        <PageTitle>Compliance</PageTitle>
        <Select
          label="Term"
          className="w-full md:w-64"
          options={options}
          value={shown}
          onChange={(event) => replaceParams({ termId: event.target.value })}
        />
      </div>
      {terms.isError && (
        <InlineError what="Terms failed to load" onRetry={() => void terms.refetch()} />
      )}
      <ComplianceBoard termId={termId} />
    </div>
  );
}
