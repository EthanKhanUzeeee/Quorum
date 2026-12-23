import { useId, useState } from 'react';
import { Button } from '../../../components/button';
import { Card } from '../../../components/card';
import { PillTabs } from '../../../components/pill-tabs';
import type { Document as ProjectDocument } from '../../../lib/types';
import type { ProjectWithFiles } from '../documents/types';
import { SaveError } from '../overview/save-error';
import { useEnterFigures, useReadDocument, type ExtractionKind } from './api';
import { emptyRow } from './rows';
import { RowsForm } from './rows-form';

const sources: Record<ExtractionKind, string> = {
  budget: 'Budget Proposal',
  liquidation: 'Liquidation Report',
};

function isSpreadsheet(name: string): boolean {
  return /\.(xlsx|csv)$/i.test(name);
}

/** Says what can be done with the uploaded file of the chosen kind. */
function Source({
  kind,
  document,
  busy,
  onRead,
}: {
  kind: ExtractionKind;
  document: ProjectDocument | null;
  busy: boolean;
  onRead: (documentId: number) => void;
}) {
  const file = document?.file;
  if (!document || !file) {
    return <p className="text-sm text-ink-2">No {sources[kind]} uploaded yet.</p>;
  }
  const readable = isSpreadsheet(file.name);
  let reason = 'Not a spreadsheet · enter figures manually';
  if (file.mime === 'application/pdf') reason = 'PDF · enter figures manually';
  return (
    <div className="flex flex-col items-start gap-2">
      <p className="text-sm break-all">
        {sources[kind]} v{document.version} · {file.name}
      </p>
      {readable ? (
        <Button busy={busy} onClick={() => onRead(document.id)}>
          Read uploaded file
        </Button>
      ) : (
        <p className="text-sm text-ink-2">{reason}</p>
      )}
    </div>
  );
}

export function ReadFigures({
  project,
  onClose,
}: {
  project: ProjectWithFiles;
  onClose: () => void;
}) {
  const titleId = useId();
  const [kind, setKind] = useState<ExtractionKind>('budget');
  const [manual, setManual] = useState(false);
  const read = useReadDocument();
  const enter = useEnterFigures(project.id);
  const document =
    kind === 'budget'
      ? project.documents.pre.budget_proposal
      : project.documents.post.liquidation_report;

  return (
    <Card role="group" aria-labelledby={titleId} className="flex min-w-0 flex-col gap-4">
      <h2 id={titleId} className="font-display text-xl font-semibold">
        {manual ? `Enter ${kind} figures` : 'Read figures'}
      </h2>
      {manual ? (
        <RowsForm
          kind={kind}
          initial={[emptyRow(1)]}
          submitLabel="Save figures"
          busy={enter.isPending}
          error={enter.error}
          onSubmit={(rows) =>
            enter.mutate(
              { kind, ...(document && { documentId: document.id }), rows },
              { onSuccess: onClose },
            )
          }
          onCancel={() => {
            enter.reset();
            setManual(false);
          }}
        />
      ) : (
        <>
          <PillTabs
            label="Kind of figures"
            tabs={[
              { id: 'budget', label: 'Budget', disabled: read.isPending },
              { id: 'liquidation', label: 'Liquidation', disabled: read.isPending },
            ]}
            value={kind}
            onChange={(next) => {
              read.reset();
              setKind(next);
            }}
            className="-mx-1"
          />
          <Source
            kind={kind}
            document={document}
            busy={read.isPending}
            onRead={(documentId) => read.mutate({ documentId, kind }, { onSuccess: onClose })}
          />
          <SaveError what="Figures not read" error={read.error} />
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="ghost" disabled={read.isPending} onClick={onClose}>
              Close form
            </Button>
            <Button variant="secondary" disabled={read.isPending} onClick={() => setManual(true)}>
              Enter manually
            </Button>
          </div>
        </>
      )}
    </Card>
  );
}
