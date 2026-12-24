import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router';
import { cx } from '../components/styles';
import { sectionAt, useSectionTo } from '../lib/section';
import type { NavItem } from './nav-items';

const STEP_DEGREES = 30;
/** Slots drawn on each side of 9 o'clock: 3 x 30 degrees fills the half circle. */
const REACH = 3;
/** Trackpads send many small deltas; this much of them counts as one step. */
const SMALL_DELTA_STEP = 80;
/** Time constant of the glide. */
const EASE_MS = 170;
/** Degrees of empty space between two seats of a ring. */
const SEAT_GAP = 7;
/** Seats and colors follow the logo's two rings; the inner ring turns the other way. */
const rings = [
  { radius: 72, width: 12, seats: 8, purple: [1, 2], turn: 'wheel-turn' },
  { radius: 52, width: 10, seats: 4, purple: [1], turn: 'wheel-turn-back' },
];
/** The logo's handle lying at 9 o'clock: 14 wide at the hub, 24 at the outer end, corners rounded. */
const POINTER = 'M-37.5 -5.5L-90.5 -10.5L-90.5 10.5L-37.5 5.5Z';

/**
 * Solid up to two steps from 9 o'clock, so every label at rest is readable; gone before the ends of
 * the arc, where pills crowd.
 */
const fade = (offset: number) => Math.min(1, Math.max(0, (2.6 - Math.abs(offset)) / 0.6));

const mod = (value: number, size: number) => ((value % size) + size) % size;

/** The same spot on an endless wheel, as the distance from zero in [-size / 2, size / 2). */
const nearest = (value: number, size: number) => mod(value + size / 2, size) - size / 2;

type Props = {
  items: NavItem[];
  /** The mouse wheel turns the menu from anywhere over this element. */
  panelRef: RefObject<HTMLElement | null>;
  /** Closed, only the edge of the rings shows. */
  open: boolean;
  onRingClick?: () => void;
  onPick?: () => void;
};

/** Endless half wheel of page links. `position` counts in items and never wraps. */
export function NavWheel({ items, panelRef, open, onRingClick, onPick }: Props) {
  const count = items.length;
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const sectionTo = useSectionTo();
  const section = `/${pathname.split('/')[1] ?? ''}`;
  const activeIndex = items.findIndex((item) => item.to === section);
  const [position, setPosition] = useState(Math.max(activeIndex, 0));
  const current = useRef(position);
  const target = useRef(position);
  const frame = useRef(0);

  // requestAnimationFrame instead of CSS, so pills follow the arc rather than cutting across it.
  const glide = useCallback(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      cancelAnimationFrame(frame.current);
      frame.current = 0;
      current.current = target.current;
      setPosition(current.current);
      return;
    }
    if (frame.current) return;
    let last = performance.now();
    const tick = (now: number) => {
      const gap = target.current - current.current;
      const done = Math.abs(gap) < 0.002;
      current.current = done
        ? target.current
        : current.current + gap * (1 - Math.exp(-Math.max(now - last, 0) / EASE_MS));
      last = now;
      setPosition(current.current);
      frame.current = done ? 0 : requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
  }, []);

  const moveTo = useCallback(
    (slot: number) => {
      target.current = slot;
      glide();
    },
    [glide],
  );

  const turnTo = useCallback(
    (index: number) => {
      let gap = nearest(index - target.current, count);
      // Half a turn is as short either way; follow the page order, as scrolling would.
      if (gap === -count / 2 && index > mod(target.current, count)) gap = count / 2;
      moveTo(target.current + gap);
    },
    [count, moveTo],
  );

  useEffect(() => {
    if (activeIndex >= 0) turnTo(activeIndex);
  }, [activeIndex, turnTo]);

  // Tabbing through turns the wheel without opening a page; closing puts it back.
  const wasOpen = useRef(open);
  useEffect(() => {
    if (wasOpen.current && !open && activeIndex >= 0) turnTo(activeIndex);
    wasOpen.current = open;
  }, [open, activeIndex, turnTo]);

  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current);
      frame.current = 0;
    },
    [],
  );

  const stepRef = useRef<(direction: number) => void>(() => {});
  useEffect(() => {
    stepRef.current = (direction) => {
      let slot = target.current + direction;
      // Admin is a page of its own, so scrolling passes it by.
      if (items[mod(slot, count)].adminOnly) slot += direction;
      moveTo(slot);
      void navigate(sectionTo(items[mod(slot, count)].to), {
        // Stepping between sections is scrolling; leaving another page is worth a Back.
        replace: sectionAt(pathname) !== null,
        state: { jump: true },
      });
    };
  });

  useEffect(() => {
    const panel = panelRef.current;
    if (!panel || !open) return;
    let pending = 0;
    const onWheel = (event: WheelEvent) => {
      // Ctrl + wheel is the browser's zoom.
      if (event.ctrlKey || event.deltaY === 0) return;
      event.preventDefault();
      // Firefox may report lines (mode 1) or pages (mode 2) instead of pixels.
      const delta = event.deltaY * (event.deltaMode === 0 ? 1 : 100);
      if (Math.sign(delta) !== Math.sign(pending)) pending = 0;
      pending += delta;
      if (Math.abs(pending) < SMALL_DELTA_STEP && Math.abs(delta) < 50) return;
      pending = 0;
      stepRef.current(Math.sign(delta));
    };
    // React's onWheel is passive, which cannot stop the page from scrolling.
    panel.addEventListener('wheel', onWheel, { passive: false });
    return () => panel.removeEventListener('wheel', onWheel);
  }, [panelRef, open]);

  const pill = (index: number, offset: number, copyKey?: number) => {
    const { to, label, icon: Icon } = items[index];
    const copy = copyKey !== undefined;
    const radians = (offset * STEP_DEGREES * Math.PI) / 180;
    return (
      <NavLink
        key={copy ? `copy-${copyKey}` : to}
        to={sectionTo(to)}
        state={{ jump: true, focus: true }}
        end={to === '/'}
        aria-hidden={copy || undefined}
        tabIndex={copy ? -1 : undefined}
        data-offset={offset}
        // A mouse press must not focus: focus turns the wheel, and copies must never hold it.
        onMouseDown={(event) => event.preventDefault()}
        onFocus={() => turnTo(index)}
        onClick={() => {
          // Turns the clicked pill in from the side it is on.
          moveTo(Math.round(current.current + offset));
          onPick?.();
        }}
        className={cx(
          'group absolute block h-11 w-38 -translate-y-1/2 cursor-pointer rounded-full outline-none hover:z-10 hover:opacity-100! focus-visible:z-10 focus-visible:opacity-100!',
          open && 'pointer-events-auto',
        )}
        style={{
          left: `${40 + 180 * (1 - Math.cos(radians))}px`,
          top: `calc(50% + min(200px, 45cqh) * ${Math.sin(radians).toFixed(4)})`,
          opacity: fade(offset),
          // Past the fade a pill would sit under its neighbour and steal its clicks.
          visibility: fade(offset) > 0 ? undefined : 'hidden',
        }}
      >
        {({ isActive }) => (
          // Grows from the right, so a bigger item reaches away from the rings, not into them.
          <span
            className={cx(
              'wheel-pill flex h-11 origin-right items-center rounded-full',
              'group-hover:shadow-lg group-focus-visible:shadow-lg',
              'group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-blue',
              isActive
                ? '-translate-x-2 scale-115 text-base font-semibold text-ink group-hover:-translate-x-3 group-hover:scale-118 group-focus-visible:-translate-x-3 group-focus-visible:scale-118'
                : 'text-sm text-ink-2 group-hover:-translate-x-2 group-hover:scale-106 group-hover:text-ink group-focus-visible:-translate-x-2 group-focus-visible:scale-106 group-focus-visible:text-ink',
            )}
          >
            <span
              data-part="bubble"
              className={cx(
                'wheel-pill relative flex size-11 shrink-0 items-center justify-center rounded-full border',
                isActive
                  ? 'border-ink bg-ink text-page'
                  : 'border-line-strong bg-surface group-hover:border-ink',
              )}
            >
              <Icon aria-hidden size={24} strokeWidth={1.5} />
            </span>
            {/* Tucked under the bubble, so the two read as one piece. */}
            <span
              data-part="bar"
              className={cx(
                'wheel-pill -ml-2 flex h-9 min-w-0 flex-1 items-center rounded-r-full border border-l-0 bg-surface pr-2 pl-4',
                isActive ? 'border-ink' : 'border-line-strong group-hover:border-ink',
              )}
            >
              {label}
            </span>
          </span>
        )}
      </NavLink>
    );
  };

  // One real link per page, in page order for Tab, at the spot nearest to 9 o'clock.
  const realOffsets = items.map((_, index) => nearest(index - position, count));
  const copies = [];
  for (let slot = Math.ceil(position - REACH); slot <= Math.floor(position + REACH); slot++) {
    const index = mod(slot, count);
    const offset = slot - position;
    if (Math.abs(offset - realOffsets[index]) > 0.5) copies.push(pill(index, offset, slot));
  }

  return (
    <nav
      aria-label="Menu wheel"
      className="relative h-full select-none overflow-clip [container-type:size]"
    >
      <div
        aria-hidden
        data-testid="wheel-rings"
        onMouseDown={(event) => event.preventDefault()}
        onClick={onRingClick}
        className={cx(
          'wheel-slide pointer-events-auto absolute top-1/2 -right-22 h-44 w-44 -translate-y-1/2 rounded-full border border-line bg-ice',
          // Half the circle is past the edge already; 40px more leaves 48px showing.
          !open && 'translate-x-10',
        )}
      >
        <svg viewBox="-88 -88 176 176" className="h-full w-full overflow-visible">
          {rings.map(({ radius, width, seats, purple, turn }) => (
            <g key={radius} className={turn}>
              {Array.from({ length: seats }, (_, seat) => (
                <circle
                  key={seat}
                  data-ring={radius}
                  r={radius}
                  fill="none"
                  className={purple.includes(seat) ? 'stroke-logo-purple' : 'stroke-logo-orange'}
                  strokeWidth={width}
                  pathLength={360}
                  strokeDasharray={`${360 / seats - SEAT_GAP} ${360 - 360 / seats + SEAT_GAP}`}
                  transform={`rotate(${(seat * 360) / seats})`}
                />
              ))}
            </g>
          ))}
          <path
            data-testid="wheel-pointer"
            d={POINTER}
            className="fill-logo-handle stroke-logo-handle"
            strokeWidth={3}
            strokeLinejoin="round"
          />
        </svg>
      </div>
      {/* Faded and pushed past the edge rather than hidden, so Tab still reaches the links. */}
      <div
        data-testid="wheel-pills"
        className={cx(
          'wheel-slide pointer-events-none absolute inset-0',
          !open && 'translate-x-full opacity-0',
        )}
      >
        {items.map((_, index) => pill(index, realOffsets[index]))}
        {copies}
      </div>
    </nav>
  );
}
