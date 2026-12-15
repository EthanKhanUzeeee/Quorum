import { ChevronDown } from 'lucide-react';
import { useId, useState } from 'react';
import { Button } from '../../../components/button';
import { Card } from '../../../components/card';
import { FileDrop } from '../../../components/file-drop';
import { InlineError } from '../../../components/inline-error';
import { StatusDot } from '../../../components/status-dot';
import { cx } from '../../../components/styles';
import type { DocType, Document as ProjectDocument, Stage } from '../../../lib/types';
import { AuditDialog } from '../../audit/audit-dialog';
import { formatDateTime } from '../../ledger/format';
import { useUploadDocument } from './api';
import { DocumentHistory } from './document-history';
import { FileDetails, LockedMark } from './file-details';
import type { ProjectWithFiles } from './types';

export type DocumentSlotProps = {
  project: ProjectWithFiles;
  stage: Stage;
  docType: DocType;
  label: string;
  document: ProjectDocument | null;
};

export function DocumentSlot({ project, stage, docType, label, document }: DocumentSlotProps) {
  const titleId = useId();
  const historyId = useId();
  const upload = useUploadDocument(project.id, docType);
  const [showHistory, setShowHistory] = useState(false);
  const [auditing, setAuditing] = useState(false);

  // The server refuses uploads to closed projects, so none are offered.
  const closed = project.status === 'cancelled' || project.status === 'cleared';
  const canUpload = project.canEdit && !closed;
  const notOpenYet =
    stage === 'post' && project.status !== 'approved' && project.status !== 'post_event';
  const auditable = docType === 'budget_proposal' || docType === 'liquidation_report';
  const canAudit =
    project.canAudit && project.status !== 'cancelled' && document?.auditStatus === 'pending';

  let uploadLabel = 'Upload';
  if (document) uploadLabel = document.locked ? 'Upload correction' : 'Upload new version';
  if (upload.isPending) uploadLabel = 'Uploading';

  return (
    <Card role="group" aria-labelledby={titleId} className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 id={titleId} className="text-base font-semibold">
          {label}
        </h3>
        {document?.locked && <LockedMark />}
      </div>

      {document && (
        <>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-mono text-sm tabular-nums">v{document.version}</span>
            {document.auditStatus !== 'not_required' && <StatusDot status={document.auditStatus} />}
          </div>
          <FileDetails file={document.file} />
          <p className="text-sm break-words text-ink/70">
            Uploaded by {document.uploadedBy.name} · {formatDateTime(document.uploadedAt)}
          </p>
          {document.auditNote && (
            <p className="text-sm break-words whitespace-pre-wrap">
              Audit note: {document.auditNote}
            </p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Button
              variant="ghost"
              aria-expanded={showHistory}
              aria-controls={showHistory ? historyId : undefined}
              onClick={() => setShowHistory(!showHistory)}
            >
              History
              <ChevronDown
                aria-hidden
                size={20}
                strokeWidth={1.5}
                className={cx(showHistory && 'rotate-180')}
              />
            </Button>
            {canAudit && <Button onClick={() => setAuditing(true)}>Audit</Button>}
          </div>
          {showHistory && (
            <div id={historyId}>
              <DocumentHistory projectId={project.id} docType={docType} />
            </div>
          )}
        </>
      )}

      {!document && !canUpload && (
        <p className="rounded-xl border border-dashed border-line px-4 py-8 text-center text-sm text-ink/70">
          Not uploaded yet
        </p>
      )}

      {canUpload && (
        <div className="flex flex-col gap-2">
          {notOpenYet && (
            <p className="text-sm text-ink/70">Uploads open once the project is approved.</p>
          )}
          {document?.locked && (
            <p className="text-sm text-ink/70">
              v{document.version} is locked and stays in history. A correction is added as a new
              version.
            </p>
          )}
          <FileDrop
            label={uploadLabel}
            disabled={notOpenYet || upload.isPending}
            onFile={(file) => upload.mutate(file)}
          />
        </div>
      )}
      {/* Outside the upload area, so the reason stays if the refreshed project closes uploads. */}
      {upload.isError && (
        <div>
          <InlineError
            what="Upload failed"
            onRetry={canUpload ? () => upload.mutate(upload.variables) : undefined}
          />
          <p className="text-sm text-ink/70">{upload.error.message}</p>
        </div>
      )}

      {auditing && auditable && (
        <AuditDialog projectId={project.id} docType={docType} onClose={() => setAuditing(false)} />
      )}
    </Card>
  );
}
