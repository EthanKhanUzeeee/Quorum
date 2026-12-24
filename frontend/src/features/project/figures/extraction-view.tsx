import { useId, useState } from 'react';
import { Link } from 'react-router';
import { Amount } from '../../../components/amount';
import { Button } from '../../../components/button';
import { Card } from '../../../components/card';
import { Dialog } from '../../../components/dialog';
import { StatTile } from '../../../components/stat-tile';
import { cx, interactive, monoLabel } from '../../../components/styles';
import { TextField } from '../../../components/text-field';
import { formatPeso } from '../../../lib/money';
import { useSectionTo } from '../../../lib/section';
import type { Extraction, LedgerEntry } from '../../../lib/types';
import { formatDate, formatDateTime } from '../../ledger/format';
import type { ProjectDetail } from '../use-project';
import { SaveError } from '../overview/save-error';
import { useConfirmFigures, useDiscardFigures, useSaveRows } from './api';
import { postedEntries, toDraft } from './rows';
import { RowsForm } from './rows-form';
import { RowsTable } from './rows-table';

const statuses = {
  draft: { label: 'Draft', dot: 'bg-wait' },
  confirmed: { label: 'Confirmed', dot: 'bg-purple' },
  discarded: { label: 'Discarded', dot: 'bg-ink-3' },
};

/** Looks like StatusDot, which only knows project and audit statuses. */
function Dot({ dot, label }: { dot: string; label: string }) {
  return (
    <span className={cx('inline-flex items-center gap-2 text-ink-2', monoLabel)}>
      <span aria-hidden className={cx('h-2 w-2 shrink-0 rounded-full', dot)} />
      {label}
    </span>
  );
}

function today(): string {
  // en-CA writes the local date as YYYY-MM-DD.
  return new Date().toLocaleDateString('en-CA');
}

function Totals({ extraction }: { extraction: Extraction }) {
  const { totals, kind } = extraction;
  const tiles = [
    ['Total funding', totals.fundingCentavos],
    ['Total expenses', totals.expenseCentavos],
    ...(kind === 'liquidation' ? [['Total returned', totals.returnedCentavos] as const] : []),
  ] as const;
  return (
    <div className="grid gap-3 lg:grid-cols-3">
      {tiles.map(([label, centavos]) => (
        <StatTile key={label} label={label} value={formatPeso(centavos)} />
      ))}
    </div>
  );
}

function Posted({ entries }: { entries: LedgerEntry[] }) {
  const sectionTo = useSectionTo();
  return (
    <Card role="status" className="flex flex-col gap-2">
      <p className={monoLabel}>
        Posted · {entries.length} {entries.length === 1 ? 'entry' : 'entries'}
      </p>
      <ul className="flex flex-col">
        {entries.map((entry) => (
          <li key={entry.id} className="border-t border-line">
            <Link
              to={sectionTo(`/ledger/${entry.id}`)}
              className={cx(
                'flex min-h-14 items-center justify-between gap-3 py-2 hover:bg-ice',
                interactive,
              )}
            >
              <span className="min-w-0 text-sm break-words">{entry.description}</span>
              <Amount entryType={entry.entryType} centavos={entry.amountCentavos} />
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function ExtractionView({
  project,
  extraction,
}: {
  project: ProjectDetail;
  extraction: Extraction;
}) {
  const titleId = useId();
  const [editing, setEditing] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [occurredOn, setOccurredOn] = useState(today);
  const [dateMissing, setDateMissing] = useState(false);
  const save = useSaveRows(extraction.id);
  const discard = useDiscardFigures(extraction.id);
  const confirm = useConfirmFigures(extraction.id);

  const { kind, status, rows, warnings } = extraction;
  const isDraft = status === 'draft';
  const canDecide = isDraft && project.canAudit;
  const busy = discard.isPending || confirm.isPending;

  const post = () => confirm.mutate(occurredOn, { onSettled: () => setReviewing(false) });

  function startConfirm() {
    setDateMissing(!occurredOn);
    if (!occurredOn) return;
    discard.reset();
    // A liquidation writes to the ledger, so the entries are listed first.
    if (kind === 'liquidation') setReviewing(true);
    else post();
  }

  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id={titleId} className="font-display text-xl font-semibold">
          {kind === 'budget' ? 'Budget figures' : 'Liquidation figures'}
        </h2>
        <Dot {...statuses[status]} />
      </div>
      <p className="text-sm text-ink-2">
        Entered by {extraction.createdBy.name} · {formatDateTime(extraction.createdAt)}
        {extraction.confirmedBy && ` · Confirmed by ${extraction.confirmedBy.name}`}
      </p>

      {/* Discarded figures are history only, so their rows are not listed. */}
      {status !== 'discarded' && (
        <>
          {warnings.length > 0 && (
            <ul aria-label="Warnings" className="flex flex-col gap-2">
              {warnings.map((warning, index) => (
                <li key={index} className="flex items-start gap-2 text-sm">
                  <span aria-hidden className="mt-2 h-2 w-2 shrink-0 rounded-full bg-wait" />
                  {warning}
                </li>
              ))}
            </ul>
          )}
          <Totals extraction={extraction} />
          <Card className="min-w-0">
            {editing && canDecide ? (
              <RowsForm
                kind={kind}
                initial={rows.map(toDraft)}
                submitLabel="Save rows"
                busy={save.isPending}
                error={save.error}
                onSubmit={(next) => save.mutate(next, { onSuccess: () => setEditing(false) })}
                onCancel={() => {
                  save.reset();
                  setEditing(false);
                }}
              />
            ) : (
              <RowsTable rows={rows} />
            )}
          </Card>
        </>
      )}

      {isDraft && !project.canAudit && <Dot dot="bg-wait" label="Waiting for treasurer" />}

      {canDecide && !editing && (
        <div className="flex flex-col gap-3">
          {kind === 'budget' && (
            <p className="text-sm text-ink-2">
              Confirming posts nothing to the ledger. The expense total becomes the suggested
              reserve at the Budget Proposal audit.
            </p>
          )}
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" disabled={busy} onClick={() => setEditing(true)}>
                Edit rows
              </Button>
              <Button
                variant="ghost"
                busy={discard.isPending}
                disabled={confirm.isPending}
                onClick={() => {
                  confirm.reset();
                  discard.mutate(undefined);
                }}
              >
                Discard
              </Button>
            </div>
            <div className="flex flex-wrap items-end gap-2">
              <TextField
                label={kind === 'budget' ? 'Confirmation date' : 'Posting date'}
                type="date"
                required
                className="font-mono tabular-nums"
                value={occurredOn}
                error={dateMissing ? 'Enter a date' : undefined}
                onChange={(event) => setOccurredOn(event.target.value)}
              />
              <Button busy={confirm.isPending} disabled={discard.isPending} onClick={startConfirm}>
                Confirm figures
              </Button>
            </div>
          </div>
        </div>
      )}

      <SaveError what="Figures not discarded" error={discard.error} />
      <SaveError what="Figures not confirmed" error={confirm.error} />
      {confirm.data && kind === 'liquidation' && <Posted entries={confirm.data.entries} />}

      <Dialog
        open={reviewing && canDecide}
        onClose={() => {
          if (!confirm.isPending) setReviewing(false);
        }}
        title="Post to the ledger"
        actions={
          <>
            <Button variant="secondary" disabled={busy} onClick={() => setReviewing(false)}>
              Close form
            </Button>
            <Button busy={confirm.isPending} onClick={post}>
              Confirm figures
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          <p className="text-sm text-ink-2">
            These entries are dated {occurredOn && formatDate(occurredOn)}. Entries cannot be
            edited, only reversed. An active reserve is released.
          </p>
          <ul className="flex flex-col">
            {postedEntries(rows).map((entry) => (
              <li
                key={entry.label}
                className="flex items-center justify-between gap-3 border-t border-line py-3"
              >
                <span className="min-w-0 text-sm break-words">
                  {entry.label} · {project.title}
                </span>
                <Amount entryType={entry.entryType} centavos={entry.centavos} />
              </li>
            ))}
          </ul>
        </div>
      </Dialog>
    </section>
  );
}
