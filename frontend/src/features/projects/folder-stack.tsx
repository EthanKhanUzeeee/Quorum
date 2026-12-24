import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { Heading } from '../../components/page-title';
import { cx } from '../../components/styles';
import { useSectionSearch } from '../../lib/section';
import type { ProjectCard as Project, ProjectStatus } from '../../lib/types';
import {
  DEPTH,
  FOLDER_HEIGHT,
  FOLDER_WIDTH,
  folderPath,
  folderPose,
  PULL_TOP,
  REST_TOP,
  RISE,
  STAGE_HEIGHT,
  type Pose,
} from './folder-geometry';
import { FolderPapers } from './folder-papers';
import { ProjectCard } from './project-card';
import { useStackPosition } from './use-stack-position';

/** Wheel or drag distance, in px, that moves one folder. */
const STEP_PX = 60;
const WHEEL_IDLE_MS = 200;
/** A press that moves less than this is still a click. */
const CLICK_SLACK = 8;
/** Pull out, cover open and papers up; then the project page opens. */
const SEQUENCE_MS = 1200;
/** How long a cancelled folder takes to get back into the stack. */
const CLOSE_MS = 450;
/** Folders shown in the pile under a pulled out one. */
const PILE = 4;

const statusLabels: Record<ProjectStatus, string> = {
  draft: 'Draft',
  pre_event: 'Pre-event',
  approved: 'Approved',
  post_event: 'Post-event',
  cleared: 'Cleared',
  cancelled: 'Cancelled',
};

/** The folder's width, shrunk when the space for the stack is narrower. */
function useFolderWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(FOLDER_WIDTH);
  useEffect(() => {
    const stage = ref.current;
    if (!stage || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      if (stage.clientWidth) setWidth(Math.min(FOLDER_WIDTH, stage.clientWidth));
    });
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The darker back panel that shows once the front cover swings down. */
function FolderBack({ width }: { width: number }) {
  const path = folderPath(width, FOLDER_HEIGHT);
  return (
    <span aria-hidden data-testid="folder-back" className="absolute inset-0">
      <span className="block h-full bg-[#050505]" style={{ clipPath: `path('${path}')` }} />
      <svg className="absolute inset-0 h-full w-full overflow-visible">
        <path d={path} fill="none" stroke="#3a3a3a" />
      </svg>
    </span>
  );
}

/** A scrollable stack of folders. Picking the front one opens it and then its project. */
export function FolderStack({ projects }: { projects: Project[] }) {
  const count = projects.length;
  const location = useLocation();
  const navigate = useNavigate();
  const search = useSectionSearch();
  // Coming back from a project, its folder is still the one in front.
  const remembered = (location.state as { folder?: number } | null)?.folder;
  const { target, position, goTo, step, canStep } = useStackPosition(
    count,
    Math.max(
      0,
      projects.findIndex((project) => project.id === remembered),
    ),
  );
  const [pickedId, setPickedId] = useState<number | null>(null);
  const [closingId, setClosingId] = useState<number | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const [stageRef, width] = useFolderWidth();
  const links = useRef(new Map<number, HTMLAnchorElement>());
  const drag = useRef<{ start: number; last: number; pending: number; moved: boolean } | null>(
    null,
  );
  const dragged = useRef(false);

  const pickedIndex = projects.findIndex((project) => project.id === pickedId);
  const picked = pickedIndex === -1 ? null : projects[pickedIndex];
  const front = picked ? pickedIndex : target;
  // The folder that is out of the stack, or still on its way back.
  const shownId = picked?.id ?? closingId;
  const rise = Math.min(count - 1, DEPTH) * RISE;
  // Low in the stage, and never above where it rests with a short stack.
  const frontTop = Math.max(rise, REST_TOP);

  function openProject(id: number) {
    // The entry left behind is the Projects section, so Back returns to this folder.
    void navigate({ pathname: '/projects', search }, { replace: true, state: { folder: id } });
    void navigate(`/projects/${id}`, { state: { fromFolder: true } });
  }

  function pick(index: number) {
    const { id, title } = projects[index];
    setAnnouncement(`Opening ${title}`);
    if (reducedMotion()) {
      openProject(id);
      return;
    }
    setClosingId(null);
    setPickedId(id);
  }

  function cancel() {
    if (!picked) return;
    setPickedId(null);
    setClosingId(picked.id);
    setAnnouncement(`Cancelled opening ${picked.title}`);
  }

  const actions = useRef({ openProject, cancel });
  useEffect(() => {
    actions.current = { openProject, cancel };
  });

  useEffect(() => {
    if (closingId === null) return;
    const timer = setTimeout(() => setClosingId(null), CLOSE_MS);
    return () => clearTimeout(timer);
  }, [closingId]);

  useEffect(() => {
    if (pickedId === null) return;
    const timer = setTimeout(() => actions.current.openProject(pickedId), SEQUENCE_MS);
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      // A dialog over the page takes Escape for itself.
      if (event.key === 'Escape' && !document.querySelector('[aria-modal="true"]')) {
        actions.current.cancel();
      }
    };
    const onClick = (event: MouseEvent) => {
      // The second half of a double click belongs to the pick that started this.
      const repeat = event.detail > 1;
      if (!repeat) actions.current.cancel();
      // A click on the stack only cancels: it must not start again or follow the link.
      if (stageRef.current?.contains(event.target as Node)) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('click', onClick, true);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('click', onClick, true);
    };
  }, [pickedId, stageRef]);

  // React's onWheel is passive, which cannot stop the page from scrolling.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || pickedId !== null) return;
    let pending = 0;
    let idle: ReturnType<typeof setTimeout> | undefined;
    const onWheel = (event: WheelEvent) => {
      // Ctrl + wheel is the browser's zoom.
      if (event.ctrlKey || event.deltaY === 0) return;
      // Inverted on purpose: wheel up goes forward through the stack, wheel down goes back.
      const direction = event.deltaY < 0 ? 1 : -1;
      if (!canStep(direction)) return;
      event.preventDefault();
      clearTimeout(idle);
      idle = setTimeout(() => (pending = 0), WHEEL_IDLE_MS);
      // Firefox may report lines (mode 1) or pages (mode 2) instead of pixels.
      const delta = event.deltaY * (event.deltaMode === 0 ? 1 : 100);
      if (Math.sign(delta) !== Math.sign(pending)) pending = 0;
      pending += delta;
      if (Math.abs(pending) < STEP_PX) return;
      pending = 0;
      step(direction);
    };
    stage.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      clearTimeout(idle);
      stage.removeEventListener('wheel', onWheel);
    };
  }, [stageRef, pickedId, step, canStep]);

  // Keyboard focus stays on whichever folder is in front.
  useEffect(() => {
    const active = document.activeElement;
    if ([...links.current.values()].some((link) => link === active)) {
      links.current.get(projects[front].id)?.focus({ preventScroll: true });
    }
  }, [front, projects]);

  function handleKeyDown(event: KeyboardEvent) {
    if (picked || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) return;
    if (step(event.key === 'ArrowUp' ? 1 : -1)) event.preventDefault();
  }

  function handlePointerDown(event: ReactPointerEvent) {
    dragged.current = false;
    if (picked || event.button !== 0) return;
    drag.current = { start: event.clientY, last: event.clientY, pending: 0, moved: false };
  }

  function handlePointerMove(event: ReactPointerEvent) {
    const state = drag.current;
    if (!state) return;
    // Let go outside the stack before it counted as a drag.
    if (event.pointerType === 'mouse' && event.buttons === 0) {
      drag.current = null;
      return;
    }
    const delta = event.clientY - state.last;
    state.last = event.clientY;
    if (!state.moved) {
      if (Math.abs(event.clientY - state.start) < CLICK_SLACK) return;
      state.moved = true;
      dragged.current = true;
      event.currentTarget.setPointerCapture?.(event.pointerId);
    }
    if (delta === 0) return;
    // Same direction as the wheel: dragging up goes forward.
    const direction = delta < 0 ? 1 : -1;
    if (!canStep(direction)) {
      // The stack swallows touch scrolling, so at an end the page is moved by hand.
      if (event.pointerType === 'touch') window.scrollBy(0, -delta);
      return;
    }
    if (Math.sign(delta) !== Math.sign(state.pending)) state.pending = 0;
    state.pending += delta;
    if (Math.abs(state.pending) < STEP_PX) return;
    state.pending = 0;
    step(direction);
  }

  const endDrag = () => {
    drag.current = null;
  };

  function handleClick(event: ReactMouseEvent, index: number) {
    // The click that ends a drag is not a pick. Enter is never part of a drag.
    if (event.detail > 0 && dragged.current) {
      dragged.current = false;
      event.preventDefault();
      return;
    }
    // Ctrl, Cmd and Shift clicks are the browser's: a new tab or window.
    if (event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    if (index === target) pick(index);
    else goTo(index);
  }

  /** The pose, and where it goes on the stage, while a folder is pulled out. */
  function pulledPose(index: number): Pose {
    if (index === pickedIndex) return { y: PULL_TOP, tilt: 0, scale: 1.04, opacity: 1 };
    const place = index < pickedIndex ? index : index - 1;
    return {
      // Tucked just under the pulled out folder, each one peeking out below the one in front.
      y: PULL_TOP + 60 + place * 16,
      tilt: -62,
      scale: 0.86,
      opacity: place < PILE ? 1 : 0,
    };
  }

  return (
    <div className="flex flex-col gap-2">
      <div
        ref={stageRef}
        role="group"
        aria-label="Project folders"
        data-testid="folder-stage"
        onKeyDown={handleKeyDown}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        // Isolated, so the folders' stacking order stays under the top bar and dialogs.
        className="relative isolate overflow-x-clip select-none"
        style={{ height: STAGE_HEIGHT, touchAction: 'pan-x pinch-zoom' }}
      >
        <ul>
          {projects.map((project, index) => {
            const pose = picked ? pulledPose(index) : folderPose(index - position);
            const y = picked ? pose.y : frontTop + pose.y;
            const hidden = pose.opacity <= 0;
            const out = project.id === shownId;
            const open = project.id === picked?.id;
            const statusId = `folder-status-${project.id}`;
            return (
              <li
                key={project.id}
                className={cx(
                  'absolute top-0 left-1/2 origin-bottom',
                  shownId !== null && 'folder-settle',
                )}
                style={{
                  width,
                  height: FOLDER_HEIGHT,
                  zIndex: out ? 1003 : 1000 - index,
                  opacity: pose.opacity,
                  visibility: hidden ? 'hidden' : undefined,
                  transform: `translate(-50%, ${y}px) perspective(1400px) rotateX(${pose.tilt}deg) scale(${pose.scale})`,
                }}
              >
                <Heading level={2} className="sr-only">
                  {project.title}
                </Heading>
                <span id={statusId} hidden>
                  {statusLabels[project.status]}
                </span>
                {out && <FolderBack width={width} />}
                {open && <FolderPapers projectId={project.id} title={project.title} />}
                <Link
                  ref={(link) => {
                    if (link) links.current.set(project.id, link);
                    else links.current.delete(project.id);
                  }}
                  to={`/projects/${project.id}`}
                  draggable={false}
                  aria-label={`Open ${project.title}`}
                  aria-describedby={statusId}
                  tabIndex={index === front ? 0 : -1}
                  onClick={(event) => handleClick(event, index)}
                  className={cx(
                    'folder-button folder-cover relative z-[2] block h-full w-full origin-bottom cursor-pointer text-left outline-none',
                    open && 'folder-cover-open',
                  )}
                >
                  <ProjectCard
                    project={project}
                    index={index}
                    width={width}
                    height={FOLDER_HEIGHT}
                    statusLabel={statusLabels[project.status]}
                  />
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
      <div aria-live="polite" className="sr-only">
        {announcement}
      </div>
    </div>
  );
}
