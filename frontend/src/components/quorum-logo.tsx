import { cx } from './styles';

// Seat colors are fixed; only the handle follows the theme (--color-logo-handle).
const ORANGE = '#FF5300';
const PURPLE = '#7C4DFF';
const CREAM = '#F4F0E8';

// Geometry measured from .work/context/design/logo-mark.png (reference pixels, centre at 0,0).
// Every shape is inset by INSET and stroked 2 x INSET in its own color to round the corners.
const INSET = 1.5;
const GAP = 8;

function point(radius: number, degrees: number) {
  // 0 degrees is straight up, clockwise.
  const radians = (degrees * Math.PI) / 180;
  return [radius * Math.sin(radians), -radius * Math.cos(radians)] as const;
}

const n = (value: number) => String(Number(value.toFixed(2)));

/** One seat between two gap lines; the gaps have parallel sides of equal width. */
function seat(inner: number, outer: number, from: number, to: number) {
  const ri = inner + INSET;
  const ro = outer - INSET;
  const half = GAP / 2 + INSET;
  const corner = (radius: number, angle: number, side: 1 | -1) =>
    point(radius, angle + side * ((Math.asin(half / radius) * 180) / Math.PI));
  const [a1, a2, a3, a4] = [
    corner(ro, from, 1),
    corner(ro, to, -1),
    corner(ri, to, -1),
    corner(ri, from, 1),
  ];
  return (
    `M${n(a1[0])} ${n(a1[1])}A${ro} ${ro} 0 0 1 ${n(a2[0])} ${n(a2[1])}` +
    `L${n(a3[0])} ${n(a3[1])}A${ri} ${ri} 0 0 0 ${n(a4[0])} ${n(a4[1])}Z`
  );
}

type Seat = { d: string; fill: string };

const seats: Seat[] = [];
// Outer ring: eight 45 degree slots; the bottom-right one is the handle, the two upper-right are purple.
for (let slot = 0; slot < 8; slot += 1) {
  if (slot === 3) continue;
  seats.push({
    d: seat(56.1, 78.9, slot * 45 - 22.5, slot * 45 + 22.5),
    fill: slot === 1 || slot === 2 ? PURPLE : ORANGE,
  });
}
// Inner ring: four seats, one purple; the short slot between 114 and 156 degrees is the handle.
for (const [from, to, fill] of [
  [316.3, 391.2, ORANGE],
  [31.2, 114.3, PURPLE],
  [156.4, 239.5, ORANGE],
  [239.5, 316.3, ORANGE],
] as const) {
  seats.push({ d: seat(28.1, 46.2, from, to), fill });
}

// A wedge along the 135 degree line, 14 wide at its start (28.5 from the centre) and 25 wide at the flat end (109.4).
const handle = (() => {
  const [ux, uy] = point(1, 135);
  const [vx, vy] = [-uy, ux];
  const at = (u: number, v: number) => `${n(ux * u + vx * v)} ${n(uy * u + vy * v)}`;
  const [start, end] = [28.5 + INSET, 109.4 - INSET];
  return `M${at(start, -7.1 + INSET)}L${at(end, -12.4 + INSET)}L${at(end, 12.4 - INSET)}L${at(start, 7.1 - INSET)}Z`;
})();

type QuorumLogoProps = {
  variant?: 'mark' | 'full';
  /** Height and width of the mark in px. */
  size?: number;
  className?: string;
};

export function QuorumLogo({ variant = 'full', size = 32, className }: QuorumLogoProps) {
  const mark = (
    <svg
      aria-hidden
      focusable="false"
      viewBox="-80 -80 170 170"
      width={size}
      height={size}
      className="shrink-0"
    >
      {seats.map(({ d, fill }) => (
        <path
          key={d}
          d={d}
          fill={fill}
          stroke={fill}
          strokeWidth={2 * INSET}
          strokeLinejoin="round"
        />
      ))}
      <path
        d={handle}
        fill={CREAM}
        stroke={CREAM}
        className="fill-logo-handle stroke-logo-handle"
        strokeWidth={2 * INSET}
        strokeLinejoin="round"
      />
    </svg>
  );
  if (variant === 'mark') return <span className={cx('inline-flex', className)}>{mark}</span>;
  // Cormorant SC draws lowercase letters as small capitals, which is the look of the reference wordmark.
  return (
    <span className={cx('inline-flex items-center gap-3', className)}>
      {mark}
      <span
        className="font-wordmark font-medium tracking-[0.15em] text-ink"
        style={{ fontSize: Math.round(size * 0.75) }}
      >
        Quorum
      </span>
    </span>
  );
}
