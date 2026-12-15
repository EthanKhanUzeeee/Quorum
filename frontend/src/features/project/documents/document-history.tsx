import { InlineError } from '../../../components/inline-error';
import { Skeleton } from '../../../components/skeleton';
import { StatusDot } from '../../../components/status-dot';
import type { DocType } from '../../../lib/types';
import { formatDateTime } from '../../ledger/format';
import { useDocumentHistory } from './api';
import { FileDetails, LockedMark } from './file-details';

/** Mounted only while the disclosure is open, so closed slots ask for nothing. */
export function DocumentHistory({ projectId, docType }: { projectId: number; docType: DocType }) {
  const history = useDocumentHistory(projectId, docType);

  if (!history.data) {
    return history.isError ? (
      <InlineError what="History failed to load" onRetry={() => void history.refetch()} />
    ) : (
      <Skeleton shape="row" />
    );
  }
  return (
    <ol className="flex flex-col">
      {history.data.map((version) => (
        <li key={version.id} className="flex flex-col gap-1 border-t border-line py-3">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-mono text-sm tabular-nums">v{version.version}</span>
            {version.auditStatus !== 'not_required' && <StatusDot status={version.auditStatus} />}
            {version.locked && <LockedMark />}
          </div>
          <p className="text-sm break-words text-ink/70">
            {version.uploadedBy.name} · {formatDateTime(version.uploadedAt)}
          </p>
          <FileDetails file={version.file} />
        </li>
      ))}
    </ol>
  );
}
