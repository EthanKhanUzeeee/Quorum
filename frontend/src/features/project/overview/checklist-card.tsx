import { Check, ChevronDown } from 'lucide-react';
import { Card } from '../../../components/card';
import { SegmentedBar } from '../../../components/segmented-bar';
import { cx, interactive, monoLabel } from '../../../components/styles';
import type { ChecklistItem, Stage } from '../../../lib/types';

const titles: Record<Stage, string> = {
  pre: 'Pre-event checklist',
  post: 'Post-event checklist',
};

function Items({ items }: { items: ChecklistItem[] }) {
  return (
    <ul className="flex flex-col">
      {items.map((item) => (
        <li key={item.key} className="flex items-center gap-3 border-t border-line py-3">
          <span aria-hidden className="flex w-5 shrink-0 justify-center">
            {item.done ? (
              <Check size={20} strokeWidth={1.5} className="text-navy" />
            ) : (
              <span className="h-2 w-2 rounded-full bg-wait" />
            )}
          </span>
          <span className={cx('text-base', !item.done && 'font-semibold')}>{item.label}</span>
          <span className="sr-only">{item.done ? 'done' : 'missing'}</span>
        </li>
      ))}
    </ul>
  );
}

const doneCount = (items: ChecklistItem[]) => items.filter((item) => item.done).length;

/** The screen's one hero: how far the current stage is. */
export function ChecklistHero({ stage, items }: { stage: Stage; items: ChecklistItem[] }) {
  const done = doneCount(items);
  return (
    <Card className="flex flex-col gap-4">
      <h2 className={cx(monoLabel, 'text-ink-3')}>{titles[stage]}</h2>
      <p className="font-display text-[56px] leading-none font-bold tracking-[-0.03em] tabular-nums lg:text-[72px]">
        {done}
        <span className="text-ink-3">/{items.length}</span>
      </p>
      <SegmentedBar done={done} total={items.length} />
      <Items items={items} />
    </Card>
  );
}

export function CollapsedChecklist({ stage, items }: { stage: Stage; items: ChecklistItem[] }) {
  return (
    <Card>
      <details className="group">
        <summary
          className={cx(
            'flex min-h-11 list-none items-center justify-between gap-3 rounded-xl hover:bg-ice [&::-webkit-details-marker]:hidden',
            interactive,
          )}
        >
          <span className={cx(monoLabel, 'text-ink-3 tabular-nums')}>
            {titles[stage]} · {doneCount(items)}/{items.length}
          </span>
          <ChevronDown
            aria-hidden
            size={20}
            strokeWidth={1.5}
            className="shrink-0 group-open:rotate-180"
          />
        </summary>
        <Items items={items} />
      </details>
    </Card>
  );
}
