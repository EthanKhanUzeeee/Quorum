import { CalendarDays, FileText, User } from 'lucide-react';
import { cx } from '../../components/styles';
import type { ProjectCard as Project } from '../../lib/types';
import { dateParts } from '../ledger/format';
import { folderPath } from './folder-geometry';

const skins = [
  'folder-dark folder-bar-orange',
  'folder-cream',
  'folder-dark folder-bar-purple',
  'folder-lilac',
  'folder-dark folder-bar-cream',
  'folder-peach',
];

/** "Nov 3 – 5, 2026", short enough for the bottom row. */
function dateRange(startsOn: string | null, endsOn: string | null): string {
  const [first, last = first] = [...new Set([startsOn, endsOn])]
    .filter((date) => date !== null)
    .map(dateParts);
  if (!first) return 'No dates';
  const from = `${first.month} ${Number(first.day)}`;
  if (first === last) return `${from}, ${first.year}`;
  if (first.year !== last.year) {
    return `${from}, ${first.year} – ${last.month} ${Number(last.day)}, ${last.year}`;
  }
  const to = first.month === last.month ? '' : `${last.month} `;
  return `${from} – ${to}${Number(last.day)}, ${first.year}`;
}

function Day({ date }: { date: string }) {
  const { day, month } = dateParts(date);
  return (
    <span className="flex items-start gap-1">
      {Number(day)}
      <span className="mt-2 text-sm font-medium tracking-normal uppercase">{month}</span>
    </span>
  );
}

function BigDate({ startsOn, endsOn }: { startsOn: string | null; endsOn: string | null }) {
  const first = startsOn ?? endsOn;
  return (
    <span className="folder-number flex h-14 items-start gap-2 text-[56px] leading-[56px]">
      {first ? <Day date={first} /> : <span className="text-[32px]">No date</span>}
      {startsOn && endsOn && startsOn !== endsOn && (
        <>
          <span>–</span>
          <Day date={endsOn} />
        </>
      )}
    </span>
  );
}

/** A dotted line from pre-docs through the event to post-docs, solid as far as documents are in. */
function Timeline({ done, total }: { done: number; total: number }) {
  return (
    <span className="flex flex-col gap-2">
      <span className="relative flex h-3 items-center">
        <span className="folder-dots absolute inset-x-0 border-t-2 border-dotted" />
        <span
          className="folder-fill absolute left-0 h-1 rounded-full"
          style={{ width: `${(done / total) * 100}%` }}
        />
        <span className="relative flex w-full justify-between">
          {[0, 1, 2].map((marker) => (
            <span key={marker} className="folder-marker h-3 w-3 rounded-full border-2" />
          ))}
        </span>
      </span>
      <span className="folder-muted flex justify-between text-xs">
        <span>Pre-docs</span>
        <span>Event</span>
        <span>Post-docs</span>
      </span>
    </span>
  );
}

function Shapes({ mirrored }: { mirrored: boolean }) {
  return (
    <svg
      viewBox="0 0 300 48"
      preserveAspectRatio="xMinYMid meet"
      className={cx('h-12 w-full', mirrored && '-scale-x-100')}
    >
      <circle cx="24" cy="24" r="24" fill="#FF5300" />
      <path d="M56 48a24 24 0 0 1 48 0Z" fill="#7C4DFF" />
      <path d="M112 0a24 24 0 0 0 48 0Z" fill="#FF5300" />
      <circle cx="192" cy="24" r="24" fill="#7C4DFF" />
      <path d="M224 0a24 24 0 0 1 0 48Z" fill="#0A0A0A" />
    </svg>
  );
}

export type ProjectCardProps = {
  project: Project;
  /** Place in the list, which picks the folder's color. */
  index: number;
  width: number;
  height: number;
  statusLabel: string;
};

/** The face of one folder. It is drawn inside the folder's button, so it holds only spans. */
export function ProjectCard({ project, index, width, height, statusLabel }: ProjectCardProps) {
  const { progress } = project;
  const done = progress.preDocs + progress.postDocs;
  const total = progress.preDocsTotal + progress.postDocsTotal;
  const skin = skins[index % skins.length];
  const path = folderPath(width, height);

  return (
    <span aria-hidden className={cx('folder-face block h-full w-full font-folder', skin)}>
      <span
        className="folder-sheet flex h-full flex-col px-4 pt-1 pb-3"
        style={{ clipPath: `path('${path}')` }}
      >
        <span
          className="block truncate text-base leading-6 font-medium"
          style={{ maxWidth: Math.round(width * 0.56) - 44 }}
        >
          {project.title}
        </span>
        <span className="folder-muted mt-2 block truncate pr-10 text-xs">
          {statusLabel} · {project.venue || 'No venue'}
        </span>
        <span className="absolute top-9 right-4 text-sm leading-4 tracking-widest">•••</span>
        <span className="mt-2 block">
          <BigDate startsOn={project.startsOn} endsOn={project.endsOn} />
        </span>
        <span className="mt-auto mb-3 block">
          {skin.startsWith('folder-dark') ? (
            <Timeline done={done} total={total} />
          ) : (
            <Shapes mirrored={index % 4 === 3} />
          )}
        </span>
        <span className="flex items-center gap-3 text-xs tabular-nums">
          <span className="flex min-w-0 flex-1 items-center gap-1">
            <User size={16} strokeWidth={1.5} className="shrink-0" />
            <span className="truncate">{project.head?.name ?? 'No head yet'}</span>
          </span>
          <span className="flex shrink-0 items-center gap-1">
            <FileText size={16} strokeWidth={1.5} />
            {done}/{total}
          </span>
          <span className="flex shrink-0 items-center gap-1">
            <CalendarDays size={16} strokeWidth={1.5} />
            {dateRange(project.startsOn, project.endsOn)}
          </span>
        </span>
      </span>
      {/* The clip cuts off borders and outlines, so the edge and focus ring are drawn on top. */}
      <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible">
        <path d={path} fill="none" className="folder-edge" />
      </svg>
    </span>
  );
}
