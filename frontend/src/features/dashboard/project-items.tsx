import { Link } from 'react-router';
import { DateBlock } from '../../components/date-block';
import { SegmentedBar } from '../../components/segmented-bar';
import { StatusDot } from '../../components/status-dot';
import { cx, interactive, monoLabel } from '../../components/styles';
import type { ProjectCard } from '../../lib/types';

const link = cx(
  'flex min-w-0 hover:bg-ice active:scale-[0.98] motion-reduce:active:scale-100',
  interactive,
);

function Progress({ label, done, total }: { label: string; done: number; total: number }) {
  return (
    <span className="flex flex-1 flex-col gap-1">
      <span className={cx(monoLabel, 'text-ink/60 tabular-nums')}>
        {label} {done}/{total}
      </span>
      <SegmentedBar done={done} total={total} />
    </span>
  );
}

/** A project I head, with how far its documents are. */
export function MyProjectItem({ project }: { project: ProjectCard }) {
  const { progress } = project;
  return (
    <Link
      to={`/projects/${project.id}`}
      className={cx(link, 'flex-col gap-3 rounded-xl border border-line bg-surface p-4')}
    >
      <span className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-base font-semibold break-words">{project.title}</span>
        <StatusDot status={project.status} />
      </span>
      <span className="flex gap-3">
        <Progress label="Pre" done={progress.preDocs} total={progress.preDocsTotal} />
        <Progress label="Post" done={progress.postDocs} total={progress.postDocsTotal} />
      </span>
    </Link>
  );
}

function DatedSummary({ project }: { project: ProjectCard }) {
  return (
    <>
      <DateBlock date={project.startsOn} />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-base font-semibold break-words">{project.title}</span>
        <span className="text-sm break-words text-ink/70">{project.venue || 'No venue'}</span>
        <StatusDot status={project.status} />
      </span>
    </>
  );
}

export function UpcomingRow({ project }: { project: ProjectCard }) {
  return (
    <Link to={`/projects/${project.id}`} className={cx(link, 'items-center gap-4 rounded-xl py-3')}>
      <DatedSummary project={project} />
    </Link>
  );
}

/** The phone's stacked card. The blue edge marks a project that is waiting on me. */
export function UpdateCard({ project, urgent }: { project: ProjectCard; urgent: boolean }) {
  return (
    <Link
      to={`/projects/${project.id}`}
      data-needs-action={urgent || undefined}
      className={cx(
        link,
        'items-center gap-4 rounded-2xl border border-line bg-surface p-4 shadow-card',
        urgent && 'border-l-4 border-l-blue',
      )}
    >
      <DatedSummary project={project} />
      {urgent && <span className="sr-only">Needs your action</span>}
    </Link>
  );
}
