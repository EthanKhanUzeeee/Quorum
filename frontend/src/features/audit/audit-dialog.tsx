import { useId, useState, type FormEvent } from 'react';
import { Button } from '../../components/button';
import { Dialog } from '../../components/dialog';
import { InlineError } from '../../components/inline-error';
import { PillTabs } from '../../components/pill-tabs';
import { Skeleton } from '../../components/skeleton';
import { TextArea } from '../../components/text-area';
import { TextField } from '../../components/text-field';
import { splitPeso } from '../../lib/money';
import type { Document as ProjectDocument } from '../../lib/types';
import { parseHundredths } from '../ledger/entry-form';
import { FileDetails } from '../project/documents/file-details';
import type { ProjectWithFiles } from '../project/documents/types';
import { SaveError } from '../project/overview/save-error';
import { useProject } from '../project/use-project';
import { useAuditDocument, type AuditInput } from './api';

export type AuditableDocType = 'budget_proposal' | 'liquidation_report';

const titles: Record<AuditableDocType, string> = {
  budget_proposal: 'Audit budget proposal',
  liquidation_report: 'Audit liquidation report',
};

/** The expense total of the newest confirmed budget figures, or null when there are none. */
function suggestedReserve(project: ProjectWithFiles): number | null {
  const budget = project.extractions.find(
    (extraction) => extraction.kind === 'budget' && extraction.status === 'confirmed',
  );
  return budget ? budget.totals.expenseCentavos : null;
}

function amountText(centavos: number | null): string {
  if (centavos === null) return '';
  const { whole, cents } = splitPeso(centavos);
  return `${whole}.${cents}`;
}

function AuditForm({
  title,
  latest,
  suggested,
  onClose,
}: {
  title: string;
  latest: ProjectDocument;
  suggested: number | null;
  onClose: () => void;
}) {
  const formId = useId();
  // Kept as opened: a newer upload must not be audited unseen. The server answers 409 instead.
  const [target] = useState(latest);
  const audit = useAuditDocument(target.id);
  const [decision, setDecision] = useState<AuditInput['decision']>('audited');
  const [note, setNote] = useState('');
  const [amount, setAmount] = useState(() => amountText(suggested));
  const [invalid, setInvalid] = useState(false);
  const needsReserve = target.docType === 'budget_proposal' && decision === 'audited';

  const close = () => {
    if (!audit.isPending) onClose();
  };

  function submit(event: FormEvent) {
    event.preventDefault();
    if (audit.isPending) return;
    const reserveCentavos = needsReserve ? parseHundredths(amount) : null;
    setInvalid(needsReserve && reserveCentavos === null);
    if (needsReserve && reserveCentavos === null) return;
    audit.mutate(
      {
        decision,
        ...(note.trim() && { note: note.trim() }),
        ...(reserveCentavos !== null && { reserveCentavos }),
      },
      { onSuccess: onClose },
    );
  }

  return (
    <Dialog
      open
      onClose={close}
      title={title}
      actions={
        <>
          <Button variant="secondary" disabled={audit.isPending} onClick={close}>
            Close form
          </Button>
          <Button type="submit" form={formId} busy={audit.isPending}>
            {decision === 'audited' ? 'Confirm audit' : 'Reject document'}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <p className="font-mono text-sm tabular-nums">v{target.version}</p>
          <FileDetails file={target.file} />
        </div>
        <PillTabs
          label="Decision"
          tabs={[
            { id: 'audited', label: 'Audited' },
            { id: 'rejected', label: 'Rejected' },
          ]}
          value={decision}
          onChange={setDecision}
        />
        {needsReserve && (
          <div className="flex flex-col gap-1">
            <TextField
              label="Reserve amount (₱)"
              required
              inputMode="decimal"
              className="font-mono tabular-nums"
              value={amount}
              error={invalid ? 'Enter an amount of 0 or more, with up to 2 decimals' : undefined}
              onChange={(event) => setAmount(event.target.value)}
            />
            <p className="text-sm text-ink/70">
              {suggested === null
                ? 'No confirmed budget figures yet.'
                : 'Pre-filled from the confirmed budget expenses.'}
            </p>
          </div>
        )}
        <TextArea
          label="Note (optional)"
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
        <SaveError what="Audit not saved" error={audit.error} />
      </form>
    </Dialog>
  );
}

/**
 * Audits the latest version of a project's budget proposal or liquidation report. It loads the
 * project itself, so any screen can open it with an id. Mount it only while open.
 */
export function AuditDialog({
  projectId,
  docType,
  onClose,
}: {
  projectId: number;
  docType: AuditableDocType;
  onClose: () => void;
}) {
  const project = useProject(projectId);
  // The API's ProjectDetail carries the documents; the shared type does not list them yet.
  const detail = project.data as ProjectWithFiles | undefined;
  const latest =
    docType === 'budget_proposal'
      ? detail?.documents.pre.budget_proposal
      : detail?.documents.post.liquidation_report;

  if (detail && latest) {
    return (
      <AuditForm
        title={titles[docType]}
        latest={latest}
        suggested={suggestedReserve(detail)}
        onClose={onClose}
      />
    );
  }

  let body = <Skeleton shape="row" />;
  if (detail) body = <p>No document to audit.</p>;
  else if (project.isError) {
    body = <InlineError what="Project failed to load" onRetry={() => void project.refetch()} />;
  }
  return (
    <Dialog
      open
      onClose={onClose}
      title={titles[docType]}
      actions={
        <Button variant="secondary" onClick={onClose}>
          Close form
        </Button>
      }
    >
      {body}
    </Dialog>
  );
}
