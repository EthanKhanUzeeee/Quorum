import { cx, monoLabel } from './styles';

export type ProjectStatus =
  'draft' | 'pre_event' | 'approved' | 'post_event' | 'cleared' | 'cancelled';
export type AuditStatus = 'not_required' | 'pending' | 'audited' | 'rejected';

type Tone = 'done' | 'active' | 'wait' | 'off';

const statuses: Record<ProjectStatus | AuditStatus, { label: string; tone: Tone }> = {
  draft: { label: 'Draft', tone: 'off' },
  pre_event: { label: 'Pre-event', tone: 'active' },
  approved: { label: 'Approved', tone: 'done' },
  post_event: { label: 'Post-event', tone: 'active' },
  cleared: { label: 'Cleared', tone: 'done' },
  cancelled: { label: 'Cancelled', tone: 'off' },
  not_required: { label: 'No audit needed', tone: 'off' },
  pending: { label: 'Pending audit', tone: 'wait' },
  audited: { label: 'Audited', tone: 'done' },
  rejected: { label: 'Rejected', tone: 'wait' },
};

const dots: Record<Tone, string> = {
  done: 'bg-navy',
  active: 'bg-blue',
  wait: 'bg-wait',
  off: 'bg-ink/50',
};

export function StatusDot({
  status,
  className,
}: {
  status: ProjectStatus | AuditStatus;
  className?: string;
}) {
  const { label, tone } = statuses[status];
  return (
    <span className={cx('inline-flex items-center gap-2 text-ink/70', monoLabel, className)}>
      <span aria-hidden data-tone={tone} className={cx('h-2 w-2 rounded-full', dots[tone])} />
      {label}
    </span>
  );
}
