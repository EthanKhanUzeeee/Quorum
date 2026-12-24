import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { NavLink, useLocation } from 'react-router';
import { cx } from '../components/styles';
import type { NavItem } from './nav-items';

const STEP_DEGREES = 30;
/** Slots drawn on each side of 9 o'clock: 3 x 30 degrees fills the half circle. */
const REACH = 3;
/** Trackpads send many small deltas; this much of them counts as one step. */
const SMALL_DELTA_STEP = 80;
const EASE_MS = 90;

/** Full up to one step from 9 o'clock, gone before the ends of the arc where pills crowd. */
const fade = (offset: number) => Math.min(1, Math.max(0, (2.6 - Math.abs(offset)) / 1.2));

const mod = (value: number, size: number) => ((value % size) + size) % size;

/** The same spot on an endless wheel, as the distance from zero in [-size / 2, size / 2). */
const nearest = (value: number, size: number) => mod(value + size / 2, size) - size / 2;

type Props = {
  items: NavItem[];
  /** The mouse wheel turns the menu from anywhere over this element. */
  panelRef: RefObject<HTMLElement | null>;
};

/** Endless half wheel of page links. `position` counts in items and never wraps. */
export function NavWheel({ items, panelRef }: Props) {
  const count = items.length;
  const section = `/${useLocation().pathname.split('/')[1] ?? ''}`;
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

  const turnTo = useCallback(
    (index: number) => {
      target.current += nearest(index - target.current, count);
      glide();
    },
    [count, glide],
  );

  useEffect(() => {
    if (activeIndex >= 0) turnTo(activeIndex);
  }, [activeIndex, turnTo]);

  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current);
      frame.current = 0;
    },
    [],
  );

  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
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
      target.current = Math.round(target.current) + Math.sign(delta);
      pending = 0;
      glide();
    };
    // React's onWheel is passive, which cannot stop the page from scrolling.
    panel.addEventListener('wheel', onWheel, { passive: false });
    return () => panel.removeEventListener('wheel', onWheel);
  }, [panelRef, glide]);

  const pill = (index: number, offset: number, copyKey?: number) => {
    const { to, label, icon: Icon } = items[index];
    const copy = copyKey !== undefined;
    const radians = (offset * STEP_DEGREES * Math.PI) / 180;
    return (
      <NavLink
        key={copy ? `copy-${copyKey}` : to}
        to={to}
        end={to === '/'}
        aria-hidden={copy || undefined}
        tabIndex={copy ? -1 : undefined}
        data-offset={offset}
        // A mouse press must not focus: focus turns the wheel, and copies must never hold it.
        onMouseDown={(event) => event.preventDefault()}
        onFocus={() => turnTo(index)}
        onClick={() => turnTo(index)}
        className="group absolute block h-11 w-35 -translate-y-1/2 cursor-pointer rounded-full outline-none hover:z-10 hover:opacity-100! focus-visible:z-10 focus-visible:opacity-100!"
        style={{
          left: `${44 + 180 * (1 - Math.cos(radians))}px`,
          top: `calc(50% + min(200px, 45cqh) * ${Math.sin(radians).toFixed(4)})`,
          opacity: fade(offset),
          // Past the fade a pill would sit under its neighbour and steal its clicks.
          visibility: fade(offset) > 0 ? undefined : 'hidden',
        }}
      >
        {({ isActive }) => (
          <span
            className={cx(
              'wheel-pill flex h-11 items-center gap-2 rounded-full border px-3',
              'group-hover:-translate-x-3.5 group-hover:scale-112 group-hover:border-blue group-hover:shadow-lg',
              'group-focus-visible:-translate-x-3.5 group-focus-visible:scale-112 group-focus-visible:border-blue group-focus-visible:shadow-lg',
              'group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-blue',
              isActive ? 'border-blue bg-blue text-on-accent' : 'border-line bg-surface text-ink',
            )}
          >
            <Icon aria-hidden size={24} strokeWidth={1.5} />
            {label}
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
    <nav aria-label="Main" className="relative min-h-80 flex-1 select-none overflow-clip [container-type:size]">
      <div
        aria-hidden
        className="absolute top-1/2 -right-22 h-44 w-44 -translate-y-1/2 rounded-full border border-line bg-ice"
      >
        <svg viewBox="-88 -88 176 176" className="h-full w-full">
          {Array.from({ length: 12 }, (_, segment) => (
            <circle
              key={segment}
              r={56}
              fill="none"
              // The logo's two seat colors; purple takes the upper left, the part on screen.
              stroke={segment >= 6 && segment <= 8 ? '#7C4DFF' : '#FF5300'}
              strokeWidth={10}
              strokeDasharray="23 329"
              transform={`rotate(${segment * 30})`}
            />
          ))}
        </svg>
      </div>
      {items.map((_, index) => pill(index, realOffsets[index]))}
      {copies}
    </nav>
  );
}
