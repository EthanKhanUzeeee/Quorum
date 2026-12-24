import { Link } from 'react-router';
import { Button } from '../../components/button';
import { SegmentedBar } from '../../components/segmented-bar';
import { StatusDot } from '../../components/status-dot';
import { cx, interactive, monoLabel } from '../../components/styles';
import { Heading } from '../../components/page-title';
import type { ComplianceCard as Card } from './api';

export function ComplianceCard({ card, onAudit }: { card: Card; onAudit?: () => void }) {
  const { segments } = card;
  return (
    // The Audit button sits beside the link, not in it: controls cannot be nested.
    <li className="flex flex-col rounded-2xl border border-line bg-surface shadow-card hover:border-line-strong">
      <Link
        to={`/projects/${card.id}`}
        className={cx('flex flex-col gap-3 rounded-2xl p-4', interactive)}
      >
        <Heading level={3} className="text-base font-semibold break-words">
          {card.title}
        </Heading>
        <StatusDot status={card.status} />
        <span className="text-sm break-words text-ink-2">{card.head?.name ?? 'No head yet'}</span>
        <SegmentedBar done={segments.done} waiting={segments.waiting} total={segments.total} />
        <span className={cx(monoLabel, 'break-words text-ink-2')}>{card.nextStep}</span>
      </Link>
      {onAudit && (
        <div className="flex flex-col px-4 pb-4">
          <Button onClick={onAudit}>Audit</Button>
        </div>
      )}
    </li>
  );
}
