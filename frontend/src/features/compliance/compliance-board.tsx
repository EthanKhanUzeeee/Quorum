import { useState, type ReactNode } from 'react';
import { InlineError } from '../../components/inline-error';
import { SegmentedBar } from '../../components/segmented-bar';
import { Skeleton } from '../../components/skeleton';
import { cx, monoLabel } from '../../components/styles';
import { useAuth } from '../../lib/auth';
import { isTreasurer } from '../../lib/permissions';
import { Heading } from '../../components/page-title';
import { AuditDialog, type AuditableDocType } from '../audit/audit-dialog';
import { pendingDocType, useCompliance, type ComplianceColumn } from './api';
import { ComplianceCard } from './compliance-card';

const columnWidth = 'flex w-[85%] min-w-0 shrink-0 snap-start flex-col gap-3 lg:w-auto';

/** Side by side from 1024px, a snapping sideways scroller below. */
function Columns({ children }: { children: ReactNode }) {
  return (
    // The padding keeps focus rings from being clipped by the scroller.
    <div className="-m-1 flex snap-x snap-mandatory scroll-px-1 gap-3 overflow-x-auto p-1 lg:grid lg:grid-cols-5 lg:overflow-visible">
      {children}
    </div>
  );
}

function Column({
  column,
  onAudit,
}: {
  column: ComplianceColumn;
  onAudit?: (projectId: number, docType: AuditableDocType) => void;
}) {
  const sum = { done: 0, waiting: 0, total: 0 };
  for (const { segments } of column.projects) {
    sum.done += segments.done;
    sum.waiting += segments.waiting;
    sum.total += segments.total;
  }
  return (
    <section aria-label={column.label} className={columnWidth}>
      {/* Room for two lines, so the bars stay level when one label wraps. */}
      <Heading
        level={2}
        className={cx(monoLabel, 'flex min-h-8 items-end justify-between gap-2 text-ink-3')}
      >
        <span>{column.label}</span>
        <span className="tabular-nums">{column.projects.length}</span>
      </Heading>
      <SegmentedBar done={sum.done} waiting={sum.waiting} total={sum.total} />
      {column.projects.length === 0 ? (
        <p className="text-sm text-ink-3">Nothing here</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {column.projects.map((card) => {
            const docType = pendingDocType(card);
            return (
              <ComplianceCard
                key={card.id}
                card={card}
                onAudit={onAudit && docType ? () => onAudit(card.id, docType) : undefined}
              />
            );
          })}
        </ul>
      )}
    </section>
  );
}

export function ComplianceBoard({ termId }: { termId: string }) {
  const { user } = useAuth();
  const compliance = useCompliance(termId);
  // Held here, not in the card: a refetch may move or remove the card under an open dialog.
  const [auditing, setAuditing] = useState<{
    projectId: number;
    docType: AuditableDocType;
  } | null>(null);
  const canAudit = user !== null && isTreasurer(user);
  const openAudit = (projectId: number, docType: AuditableDocType) =>
    setAuditing({ projectId, docType });

  return (
    <>
      {compliance.isError && (
        <InlineError what="Compliance failed to load" onRetry={() => void compliance.refetch()} />
      )}
      {compliance.isPending && (
        <Columns>
          {[0, 1, 2, 3, 4].map((index) => (
            <div key={index} className={columnWidth}>
              <Skeleton shape="card" />
            </div>
          ))}
        </Columns>
      )}
      {compliance.data && (
        <Columns>
          {compliance.data.columns.map((column) => (
            <Column
              key={column.key}
              column={column}
              onAudit={canAudit && column.key === 'to_audit' ? openAudit : undefined}
            />
          ))}
        </Columns>
      )}
      {auditing && <AuditDialog {...auditing} onClose={() => setAuditing(null)} />}
    </>
  );
}
