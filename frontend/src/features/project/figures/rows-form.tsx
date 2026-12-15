import { Plus, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Button } from '../../../components/button';
import { IconButton } from '../../../components/icon-button';
import { Label } from '../../../components/label';
import { Select } from '../../../components/select';
import { TextField } from '../../../components/text-field';
import { formatPeso } from '../../../lib/money';
import type { ExtractionRow } from '../../../lib/types';
import { lineCentavos, type FieldErrors } from '../../ledger/entry-form';
import { SaveError } from '../overview/save-error';
import type { ExtractionKind } from './api';
import {
  categoryOptions,
  changeType,
  draftTotals,
  emptyRow,
  rowGroups,
  validateRows,
  type RowDraft,
  type RowType,
} from './rows';

export type RowsFormProps = {
  kind: ExtractionKind;
  initial: RowDraft[];
  submitLabel: string;
  busy: boolean;
  error: Error | null;
  onSubmit: (rows: ExtractionRow[]) => void;
  onCancel: () => void;
};

export function RowsForm({
  kind,
  initial,
  submitLabel,
  busy,
  error,
  onSubmit,
  onCancel,
}: RowsFormProps) {
  const [drafts, setDrafts] = useState(initial);
  const [errors, setErrors] = useState<FieldErrors>({});

  const update = (key: number, change: (draft: RowDraft) => RowDraft) =>
    setDrafts((list) => list.map((draft) => (draft.key === key ? change(draft) : draft)));
  const set = (key: number, change: Partial<RowDraft>) =>
    update(key, (draft) => ({ ...draft, ...change }));
  const add = () => setDrafts([...drafts, emptyRow(Math.max(0, ...drafts.map((d) => d.key)) + 1)]);

  // Returned cash only exists after an event, so budgets do not offer it.
  const typesFor = (current: RowType) =>
    rowGroups
      .filter(
        (group) => group.type !== 'returned' || kind === 'liquidation' || current === 'returned',
      )
      .map((group) => ({ value: group.type, label: group.typeLabel }));

  function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const result = validateRows(drafts);
    setErrors(result.errors ?? {});
    if (result.rows) onSubmit(result.rows);
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      {drafts.map((draft, index) => {
        const amount = lineCentavos(draft.quantity, draft.unitPrice);
        const errorFor = (field: string) => errors[`rows.${index}.${field}`];
        return (
          <div
            key={draft.key}
            role="group"
            aria-label={`Row ${index + 1}`}
            className="grid grid-cols-2 gap-3 border-b border-line pb-4 lg:grid-cols-6"
          >
            <Select
              label="Type"
              options={typesFor(draft.type)}
              value={draft.type}
              onChange={(event) =>
                update(draft.key, (old) => changeType(old, event.target.value as RowType))
              }
            />
            <Select
              label="Category"
              className="lg:col-span-2"
              options={categoryOptions(draft.category)}
              value={draft.category}
              error={errorFor('category')}
              onChange={(event) =>
                set(draft.key, { category: event.target.value as RowDraft['category'] })
              }
            />
            <TextField
              label="Particular"
              className="col-span-2 lg:col-span-3"
              value={draft.particular}
              error={errorFor('particular')}
              onChange={(event) => set(draft.key, { particular: event.target.value })}
            />
            <TextField
              label="Quantity"
              inputMode="decimal"
              className="font-mono tabular-nums lg:col-span-2"
              value={draft.quantity}
              error={errorFor('quantity')}
              onChange={(event) => set(draft.key, { quantity: event.target.value })}
            />
            <TextField
              label="Unit price (₱)"
              inputMode="decimal"
              className="font-mono tabular-nums lg:col-span-2"
              value={draft.unitPrice}
              error={errorFor('unitPrice')}
              onChange={(event) => set(draft.key, { unitPrice: event.target.value })}
            />
            <div className="col-span-2 flex items-center justify-end gap-2 self-end">
              <span className="font-mono tabular-nums">
                {amount === null ? '—' : formatPeso(amount)}
              </span>
              <IconButton
                icon={Trash2}
                label={`Remove row ${index + 1}`}
                disabled={drafts.length === 1 || busy}
                onClick={() => {
                  setDrafts(drafts.filter((other) => other.key !== draft.key));
                  // Errors are keyed by position, which a removal shifts.
                  setErrors({});
                }}
              />
            </div>
          </div>
        );
      })}
      <Button variant="secondary" className="self-start" disabled={busy} onClick={add}>
        <Plus aria-hidden size={20} strokeWidth={1.5} />
        Add row
      </Button>
      <dl className="flex flex-col gap-2">
        {draftTotals(drafts)
          .filter((group) => group.type !== 'returned' || kind === 'liquidation')
          .map((group) => (
            <div key={group.type} className="flex items-center justify-between gap-4">
              <dt>
                <Label>{group.label}</Label>
              </dt>
              <dd className="font-mono font-semibold tabular-nums">
                {formatPeso(group.totalCentavos)}
              </dd>
            </div>
          ))}
      </dl>
      {errors.rows && <p className="text-sm text-wait">{errors.rows}</p>}
      <SaveError what="Figures not saved" error={error} />
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="ghost" disabled={busy} onClick={onCancel}>
          Close form
        </Button>
        <Button type="submit" busy={busy}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
