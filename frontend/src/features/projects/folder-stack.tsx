import { X } from 'lucide-react';
import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { Link } from 'react-router';
import { Heading } from '../../components/page-title';
import { cx, interactive } from '../../components/styles';
import type { ProjectCard as Project, ProjectStatus } from '../../lib/types';
import {
  DEPTH,
  FOLDER_HEIGHT,
  FOLDER_WIDTH,
  folderPose,
  OPEN_TOP,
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
/** How long a folder takes to shut: the papers go back, then it rejoins the stack. */
const CLOSE_MS = 450;
/** Folders shown in the pile under an open one. */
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

/** A scrollable stack of folders. The front one opens to show its documents. */
export function FolderStack({ projects }: { projects: Project[] }) {
  const count = projects.length;
  const { target, position, goTo, step, canStep } = useStackPosition(count);
  const [openId, setOpenId] = useState<number | null>(null);
  const [closingId, setClosingId] = useState<number | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const [stageRef, width] = useFolderWidth();
  const buttons = useRef(new Map<number, HTMLButtonElement>());
  const drag = useRef<{ start: number; last: number; pending: number; moved: boolean } | null>(
    null,
  );
  const dragged = useRef(false);

  const openIndex = projects.findIndex((project) => project.id === openId);
  const open = openIndex === -1 ? null : projects[openIndex];
  const front = open ? openIndex : target;
  // The folder whose papers are on screen: the open one, or the one still shutting.
  const shown = open ?? projects.find((project) => project.id === closingId);
  const rise = Math.min(count - 1, DEPTH) * RISE;
  // Low in the stage, and never above where it opens, so shutting only moves it down.
  const frontTop = Math.max(rise, OPEN_TOP);

  function show(index: number) {
    goTo(index);
    setClosingId(null);
    setOpenId(projects[index].id);
    setAnnouncement(`Opened ${projects[index].title}`);
  }

  function close() {
    if (!open) return;
    setOpenId(null);
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) setClosingId(open.id);
    setAnnouncement(`Closed ${open.title}`);
    buttons.current.get(open.id)?.focus({ preventScroll: true });
  }

  const closeRef = useRef(close);
  useEffect(() => {
    closeRef.current = close;
  });

  useEffect(() => {
    if (closingId === null) return;
    const timer = setTimeout(() => setClosingId(null), CLOSE_MS);
    return () => clearTimeout(timer);
  }, [closingId]);

  useEffect(() => {
    if (openId === null) return;
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      // A dialog over the page takes Escape for itself.
      if (event.key === 'Escape' && !document.querySelector('[aria-modal="true"]')) {
        closeRef.current();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [openId]);

  // React's onWheel is passive, which cannot stop the page from scrolling.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || openId !== null) return;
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
  }, [stageRef, openId, step, canStep]);

  // Keyboard focus stays on whichever folder is in front.
  useEffect(() => {
    const active = document.activeElement;
    if ([...buttons.current.values()].some((button) => button === active)) {
      buttons.current.get(projects[front].id)?.focus({ preventScroll: true });
    }
  }, [front, projects]);

  function handleKeyDown(event: KeyboardEvent) {
    if (open || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) return;
    if (step(event.key === 'ArrowUp' ? 1 : -1)) event.preventDefault();
  }

  function handlePointerDown(event: ReactPointerEvent) {
    dragged.current = false;
    if (open || event.button !== 0) return;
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

  function handleClick(index: number, byPointer: boolean) {
    // The click that ends a drag is not a pick. Enter and Space are never part of a drag.
    if (byPointer && dragged.current) {
      dragged.current = false;
      return;
    }
    if (open) {
      if (index === openIndex) close();
      else show(index);
    } else if (index === target) show(index);
    else goTo(index);
  }

  /** The pose, and where it goes on the stage, while a folder is open. */
  function openPose(index: number): Pose {
    if (index === openIndex) return { y: OPEN_TOP, tilt: 0, scale: 1, opacity: 1 };
    const place = index < openIndex ? index : index - 1;
    return {
      // Tucked just under the open folder, each one peeking out below the one in front.
      y: OPEN_TOP + 60 + place * 16,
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
        style={{ height: STAGE_HEIGHT, touchAction: open ? 'auto' : 'pan-x pinch-zoom' }}
      >
        {shown && (
          <>
            <div
              aria-hidden
              className="absolute left-1/2 -translate-x-1/2 rounded-2xl border border-line-strong bg-[#050505]"
              style={{
                top: 16,
                height: OPEN_TOP + FOLDER_HEIGHT - 8,
                width: Math.min(width + 16, FOLDER_WIDTH + 16),
                zIndex: 900,
              }}
            />
            <div className="absolute inset-x-0 top-0 mx-auto" style={{ width, zIndex: 1002 }}>
              <FolderPapers
                key={shown.id}
                projectId={shown.id}
                title={shown.title}
                closing={!open}
              />
            </div>
          </>
        )}
        <ul>
          {projects.map((project, index) => {
            const pose = open ? openPose(index) : folderPose(index - position);
            const y = open ? pose.y : frontTop + pose.y;
            const hidden = pose.opacity <= 0;
            // Above its own papers while open or shutting.
            const zIndex = project.id === shown?.id ? 1003 : 1000 - index;
            return (
              <li
                key={project.id}
                className={cx('absolute top-0 left-1/2 origin-bottom', shown && 'folder-settle')}
                style={{
                  width,
                  height: FOLDER_HEIGHT,
                  zIndex,
                  opacity: pose.opacity,
                  visibility: hidden ? 'hidden' : undefined,
                  transform: `translate(-50%, ${y}px) perspective(1400px) rotateX(${pose.tilt}deg) scale(${pose.scale})`,
                }}
              >
                <Heading level={2} className="sr-only">
                  {project.title}
                </Heading>
                <button
                  ref={(button) => {
                    if (button) buttons.current.set(project.id, button);
                    else buttons.current.delete(project.id);
                  }}
                  type="button"
                  aria-label={`${project.title}, ${statusLabels[project.status]}`}
                  aria-expanded={index === openIndex}
                  tabIndex={index === front ? 0 : -1}
                  onClick={(event) => handleClick(index, event.detail > 0)}
                  className="folder-button relative block h-full w-full cursor-pointer text-left outline-none"
                >
                  <ProjectCard
                    project={project}
                    index={index}
                    width={width}
                    height={FOLDER_HEIGHT}
                    statusLabel={statusLabels[project.status]}
                  />
                </button>
              </li>
            );
          })}
        </ul>
        {open && (
          <div className="absolute inset-x-0 bottom-2 z-[1004] flex justify-center gap-3">
            <Link
              to={`/projects/${open.id}`}
              className={cx(
                'inline-flex h-11 items-center rounded-xl bg-blue px-4 text-base font-semibold text-on-accent hover:bg-blue-strong',
                interactive,
              )}
            >
              Open project
            </Link>
            <button
              type="button"
              onClick={close}
              className={cx(
                'inline-flex h-11 items-center gap-2 rounded-xl border border-line bg-surface px-4 text-base text-ink hover:bg-ice',
                interactive,
              )}
            >
              <X aria-hidden size={20} strokeWidth={1.5} />
              Close folder
            </button>
          </div>
        )}
      </div>
      <div aria-live="polite" className="sr-only">
        {announcement}
      </div>
    </div>
  );
}
