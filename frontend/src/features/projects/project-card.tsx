import { Folder } from 'lucide-react';
import { Link } from 'react-router';
import { SegmentedBar } from '../../components/segmented-bar';
import { StatusDot } from '../../components/status-dot';
import { cx, interactive, monoLabel } from '../../components/styles';
import { Heading } from '../../components/page-title';
import type { ProjectCard as Project } from '../../lib/types';
import { formatDate } from '../ledger/format';

function dateRange(startsOn: string | null, endsOn: string | null): string {
  const dates = [...new Set([startsOn, endsOn])].filter((date) => date !== null);
  return dates.length > 0 ? dates.map(formatDate).join(' – ') : 'No dates';
}

function Progress({ label, done, total }: { label: string; done: number; total: number }) {
  return (
    <div className="flex flex-1 flex-col gap-1">
      <span className={cx(monoLabel, 'text-ink-3 tabular-nums')}>
        {label} {done}/{total}
      </span>
      <SegmentedBar done={done} total={total} />
    </div>
  );
}

export function ProjectCard({ project }: { project: Project }) {
  const { progress } = project;
  return (
    <Link
      to={`/projects/${project.id}`}
      className={cx(
        'flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-card hover:border-line-strong',
        interactive,
      )}
    >
      <div className="flex h-32 shrink-0 items-center justify-center bg-ice">
        <Folder aria-hidden size={48} strokeWidth={1.5} className="text-navy" />
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex flex-col gap-1">
          <Heading level={2} className="font-display text-xl font-semibold break-words">
            {project.title}
          </Heading>
          <span className={cx(monoLabel, 'text-ink-3')}>{project.term.label}</span>
        </div>
        <div className="flex flex-col gap-1 font-mono text-xs text-ink-2 tabular-nums">
          <span className="break-words">{project.venue || 'No venue'}</span>
          <span>{dateRange(project.startsOn, project.endsOn)}</span>
        </div>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm text-ink-2">{project.head?.name ?? 'No head yet'}</span>
          <StatusDot status={project.status} />
        </div>
        <div className="flex gap-3">
          <Progress label="Pre" done={progress.preDocs} total={progress.preDocsTotal} />
          <Progress label="Post" done={progress.postDocs} total={progress.postDocsTotal} />
        </div>
      </div>
    </Link>
  );
}
