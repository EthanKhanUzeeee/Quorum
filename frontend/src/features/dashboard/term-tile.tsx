import { SegmentedBar } from '../../components/segmented-bar';
import { StatusDot } from '../../components/status-dot';
import { cx, monoLabel } from '../../components/styles';
import type { ProjectStatus, Term } from '../../lib/types';
import { NoCurrentTerm } from './no-current-term';
import { Tile } from './tile';

const statuses: ProjectStatus[] = [
  'draft',
  'pre_event',
  'approved',
  'post_event',
  'cleared',
  'cancelled',
];

export function TermTile({
  term,
  counts,
  className,
}: {
  term: Term | null;
  counts: Record<ProjectStatus, number>;
  className?: string;
}) {
  const inProgress = counts.pre_event + counts.approved + counts.post_event;
  // Cancelled projects will never be cleared, so they are left out of the bar.
  const total = counts.draft + inProgress + counts.cleared;
  return (
    <Tile title="Current term" className={className}>
      {term ? (
        <>
          <p className="font-display text-xl font-semibold break-words">{term.label}</p>
          <div className="flex flex-col gap-2">
            <SegmentedBar done={counts.cleared} waiting={inProgress} total={total} />
            <p className={cx(monoLabel, 'text-ink-3')}>
              {counts.cleared} cleared · {inProgress} in progress
            </p>
          </div>
          <ul
            aria-label="Projects by status"
            className="grid gap-x-8 gap-y-2 md:grid-cols-2 lg:grid-cols-1"
          >
            {statuses.map((status) => (
              <li key={status} className="flex items-center justify-between gap-3">
                <StatusDot status={status} />
                <span className="font-mono text-sm tabular-nums">{counts[status]}</span>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <NoCurrentTerm />
      )}
    </Tile>
  );
}
