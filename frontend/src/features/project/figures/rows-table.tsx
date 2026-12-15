import { cx, monoLabel } from '../../../components/styles';
import { formatPeso } from '../../../lib/money';
import type { ExtractionRow } from '../../../lib/types';
import { categoryLabels } from '../../ledger/format';
import { groupRows } from './rows';

// Narrow screens keep particular and amount; the other columns move under the particular.
const wide = 'hidden lg:table-cell';
const head = cx(monoLabel, 'px-2 py-2 font-normal text-ink/60');
const cell = 'px-2 py-3 align-top text-sm';
const number = 'text-right font-mono tabular-nums';

/** One table per group. Fixed column widths keep the groups lined up with each other. */
export function RowsTable({ rows }: { rows: ExtractionRow[] }) {
  return (
    <div className="flex flex-col gap-6">
      {groupRows(rows).map((group) => (
        <table key={group.type} className="w-full table-fixed border-collapse">
          <caption className="px-2 pb-2 text-left">
            <span className="flex items-center justify-between gap-4">
              <span className={cx(monoLabel, 'text-ink/60')}>{group.label}</span>{' '}
              <span className="font-mono font-semibold tabular-nums">
                {formatPeso(group.totalCentavos)}
              </span>
            </span>
          </caption>
          <thead className="hidden lg:table-header-group">
            <tr className="border-t border-line">
              <th scope="col" className={cx(head, wide, 'w-24 text-left')}>
                Type
              </th>
              <th scope="col" className={cx(head, 'text-left')}>
                Particular
              </th>
              <th scope="col" className={cx(head, wide, 'w-32 text-left')}>
                Category
              </th>
              <th scope="col" className={cx(head, wide, 'w-16 text-right')}>
                Qty
              </th>
              <th scope="col" className={cx(head, wide, 'w-32 text-right')}>
                Unit price
              </th>
              <th scope="col" className={cx(head, 'w-32 text-right')}>
                Amount
              </th>
            </tr>
          </thead>
          <tbody>
            {group.rows.map((row, index) => (
              <tr key={index} className="border-t border-line">
                <td className={cx(cell, wide)}>{group.typeLabel}</td>
                <td className={cx(cell, 'break-words')}>
                  {row.particular}
                  <span className="block text-ink/70 lg:hidden">
                    {categoryLabels[row.category]} · {row.quantity} ×{' '}
                    {formatPeso(row.unitPriceCentavos)}
                  </span>
                </td>
                <td className={cx(cell, wide, 'break-words')}>{categoryLabels[row.category]}</td>
                <td className={cx(cell, wide, number)}>{row.quantity}</td>
                <td className={cx(cell, wide, number)}>{formatPeso(row.unitPriceCentavos)}</td>
                <td className={cx(cell, number, 'w-32 break-words')}>
                  {formatPeso(row.amountCentavos)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ))}
    </div>
  );
}
