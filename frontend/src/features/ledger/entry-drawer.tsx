import { FileText } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { Amount } from '../../components/amount';
import { Drawer } from '../../components/drawer';
import { InlineError } from '../../components/inline-error';
import { Label } from '../../components/label';
import { Skeleton } from '../../components/skeleton';
import { cx } from '../../components/styles';
import { ApiError } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { formatPeso } from '../../lib/money';
import { isTreasurer } from '../../lib/permissions';
import { useSectionSearch } from '../../lib/section';
import type { FileRef, LedgerLine } from '../../lib/types';
import { useLedgerEntry, type LedgerEntryDetail } from './api';
import { categoryLabels, formatDate, formatDateTime } from './format';
import { ReverseEntry } from './reverse-entry';

const link =
  'rounded-xl text-blue underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue';
const tapLink = cx(link, 'inline-flex min-h-11 items-center gap-2');

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <dt>
        <Label>{label}</Label>
      </dt>
      <dd className="break-words">{children}</dd>
    </div>
  );
}

function Lines({ lines }: { lines: LedgerLine[] }) {
  if (lines.length === 0) return <p className="text-sm text-ink-2">No itemized lines.</p>;
  const total = lines.reduce((sum, line) => sum + line.amountCentavos, 0);
  const number = 'py-2 pl-2 text-right font-mono whitespace-nowrap';
  const head = 'py-2 pl-2 text-right font-normal';
  return (
    <div className="overflow-x-auto">
      <table aria-label="Itemized lines" className="w-full text-sm">
        <thead>
          <tr className="border-b border-line">
            <th scope="col" className="py-2 text-left font-normal">
              <Label>Particular</Label>
            </th>
            <th scope="col" className={head}>
              <Label>Qty</Label>
            </th>
            <th scope="col" className={head}>
              <Label>Unit price</Label>
            </th>
            <th scope="col" className={head}>
              <Label>Amount</Label>
            </th>
          </tr>
        </thead>
        <tbody>
          {lines.map((line) => (
            <tr key={line.position} className="border-b border-line align-top">
              <td className="py-2 break-words">
                {line.particular}
                {line.receipt && (
                  <a
                    href={line.receipt.url}
                    target="_blank"
                    rel="noreferrer"
                    className={cx(link, 'block py-2')}
                  >
                    View receipt
                  </a>
                )}
              </td>
              <td className={number}>{Number(line.quantity)}</td>
              <td className={number}>{formatPeso(line.unitPriceCentavos)}</td>
              <td className={number}>{formatPeso(line.amountCentavos)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="font-semibold">
            <th scope="row" colSpan={3} className="py-2 text-left">
              Total
            </th>
            <td className={number}>{formatPeso(total)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

function Receipt({ file }: { file: FileRef }) {
  return (
    <section className="flex flex-col gap-2">
      <Label>Receipt</Label>
      {file.mime.startsWith('image/') ? (
        <img
          src={file.url}
          alt={`Receipt: ${file.name}`}
          className="max-h-96 w-full rounded-xl border border-line object-contain"
        />
      ) : (
        <a href={file.url} target="_blank" rel="noreferrer" className={tapLink}>
          <FileText aria-hidden size={20} strokeWidth={1.5} />
          <span className="break-all">{file.name}</span>
        </a>
      )}
    </section>
  );
}

function EntryDetail({ entry }: { entry: LedgerEntryDetail }) {
  const { state } = useLocation();
  const search = useSectionSearch();
  const { user } = useAuth();
  const canReverse =
    user !== null &&
    isTreasurer(user) &&
    entry.category !== 'reversal' &&
    entry.reversesEntryId === null &&
    entry.reversedByEntryId === null;
  // Replacing keeps one history step for the drawer, so Close still returns to the list.
  const related = (id: number, text: string) => (
    <Link to={{ pathname: `/ledger/${id}`, search }} state={state} replace className={tapLink}>
      {text} #{id}
    </Link>
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col items-start gap-2">
        <span
          className={cx(
            'inline-flex h-8 items-center rounded-full border px-3 text-sm',
            entry.entryType === 'addition' ? 'border-add text-add' : 'border-deduct text-deduct',
          )}
        >
          {entry.entryType === 'addition' ? 'Addition' : 'Deduction'}
        </span>
        <Amount
          entryType={entry.entryType}
          centavos={entry.amountCentavos}
          className="font-display text-[32px] font-bold tracking-[-0.03em]"
        />
      </div>

      <dl className="grid grid-cols-2 gap-4">
        <Fact label="Category">{categoryLabels[entry.category]}</Fact>
        <Fact label="Date">{formatDate(entry.occurredOn)}</Fact>
        <div className="col-span-2">
          <Fact label="Description">{entry.description}</Fact>
        </div>
        {entry.project && (
          <div className="col-span-2">
            <Fact label="Project">
              <Link to={`/projects/${entry.project.id}`} className={tapLink}>
                {entry.project.title}
              </Link>
            </Fact>
          </div>
        )}
      </dl>

      <section className="flex flex-col gap-1">
        <Label>Balance before → after</Label>
        <p className="font-mono">
          {formatPeso(entry.balanceBeforeCentavos)} → {formatPeso(entry.balanceAfterCentavos)}
        </p>
      </section>

      <Lines lines={entry.lines} />
      {entry.receipt && <Receipt file={entry.receipt} />}

      <p className="text-sm text-ink-2">
        Confirmed by {entry.confirmedBy.name} ·{' '}
        <time dateTime={entry.confirmedAt}>{formatDateTime(entry.confirmedAt)}</time>
      </p>

      {(entry.reversesEntryId !== null || entry.reversedByEntryId !== null) && (
        <div className="flex flex-wrap gap-4">
          {entry.reversesEntryId !== null && related(entry.reversesEntryId, 'Reversal of')}
          {entry.reversedByEntryId !== null && related(entry.reversedByEntryId, 'Reversed by')}
        </div>
      )}

      {canReverse && <ReverseEntry entryId={entry.id} />}
    </div>
  );
}

/** `entryId` is the raw URL segment; the drawer is open whenever there is one. */
export function EntryDrawer({ entryId }: { entryId: string | undefined }) {
  const navigate = useNavigate();
  const { state } = useLocation();
  const search = useSectionSearch();
  const id = entryId && /^\d+$/.test(entryId) ? Number(entryId) : null;
  const { data, error, refetch } = useLedgerEntry(id);
  const missing = id === null || (error instanceof ApiError && error.status === 404);

  function close() {
    if ((state as { fromList?: boolean } | null)?.fromList) void navigate(-1);
    else void navigate({ pathname: '/ledger', search }, { replace: true });
  }

  let body: ReactNode;
  if (data) body = <EntryDetail key={data.id} entry={data} />;
  else if (missing) body = <InlineError what="Entry not found" />;
  else if (error) {
    body = <InlineError what="Entry failed to load" onRetry={() => void refetch()} />;
  } else body = <Skeleton shape="card" />;

  return (
    <Drawer
      open={entryId !== undefined}
      onClose={close}
      title={id === null ? 'Ledger entry' : `Entry #${id}`}
    >
      {body}
    </Drawer>
  );
}
