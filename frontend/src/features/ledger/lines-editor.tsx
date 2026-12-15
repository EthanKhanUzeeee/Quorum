import { Plus, Trash2 } from 'lucide-react';
import { Button } from '../../components/button';
import { IconButton } from '../../components/icon-button';
import { Label } from '../../components/label';
import { TextField } from '../../components/text-field';
import { formatPeso } from '../../lib/money';
import { lineCentavos, linesTotal, type FieldErrors, type LineDraft } from './entry-form';

export function emptyLine(key: number): LineDraft {
  return { key, particular: '', quantity: '1', unitPrice: '' };
}

export type LinesEditorProps = {
  lines: LineDraft[];
  onChange: (lines: LineDraft[]) => void;
  errors: FieldErrors;
};

export function LinesEditor({ lines, onChange, errors }: LinesEditorProps) {
  const update = (key: number, change: Partial<LineDraft>) =>
    onChange(lines.map((line) => (line.key === key ? { ...line, ...change } : line)));
  const add = () => onChange([...lines, emptyLine(Math.max(0, ...lines.map((l) => l.key)) + 1)]);
  const totalError = errors.lines ?? errors.amountCentavos;

  return (
    <div className="flex flex-col gap-4">
      {lines.map((line, index) => {
        const amount = lineCentavos(line.quantity, line.unitPrice);
        return (
          <div
            key={line.key}
            role="group"
            aria-label={`Line ${index + 1}`}
            className="flex flex-col gap-3 border-b border-line pb-4"
          >
            <TextField
              label="Particular"
              value={line.particular}
              error={errors[`lines.${index}.particular`]}
              onChange={(event) => update(line.key, { particular: event.target.value })}
            />
            <div className="grid grid-cols-2 gap-3">
              <TextField
                label="Quantity"
                inputMode="decimal"
                className="font-mono tabular-nums"
                value={line.quantity}
                error={errors[`lines.${index}.quantity`]}
                onChange={(event) => update(line.key, { quantity: event.target.value })}
              />
              <TextField
                label="Unit price (₱)"
                inputMode="decimal"
                className="font-mono tabular-nums"
                value={line.unitPrice}
                error={errors[`lines.${index}.unitPriceCentavos`]}
                onChange={(event) => update(line.key, { unitPrice: event.target.value })}
              />
            </div>
            <div className="flex items-center justify-end gap-2">
              <span className="font-mono tabular-nums">
                {amount === null ? '—' : formatPeso(amount)}
              </span>
              <IconButton
                icon={Trash2}
                label={`Remove line ${index + 1}`}
                disabled={lines.length === 1}
                onClick={() => onChange(lines.filter((other) => other.key !== line.key))}
              />
            </div>
          </div>
        );
      })}
      <Button variant="secondary" className="self-start" onClick={add}>
        <Plus aria-hidden size={20} strokeWidth={1.5} />
        Add line
      </Button>
      <div className="flex items-center justify-between gap-4">
        <Label>Total</Label>
        <output aria-label="Lines total" className="font-mono text-xl font-semibold tabular-nums">
          {formatPeso(linesTotal(lines))}
        </output>
      </div>
      {totalError && <p className="text-sm text-wait">{totalError}</p>}
    </div>
  );
}
