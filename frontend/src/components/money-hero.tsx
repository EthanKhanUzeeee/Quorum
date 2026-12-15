import { useEffect, useRef, useState } from 'react';
import { formatPeso, splitPeso } from '../lib/money';
import { cx } from './styles';

const DURATION_MS = 400;

function prefersStill(): boolean {
  // Without matchMedia the preference is unknown, so do not animate.
  return !window.matchMedia || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function useCountUp(target: number): number {
  const [still] = useState(prefersStill);
  const [shown, setShown] = useState(still ? target : 0);
  const shownRef = useRef(shown);

  useEffect(() => {
    if (still) return;
    const from = shownRef.current;
    let start: number | undefined;
    let frame = requestAnimationFrame(function tick(now: number) {
      // Timed from the first frame: frame timestamps need not share a clock with performance.now().
      start ??= now;
      const t = Math.min(1, (now - start) / DURATION_MS);
      const eased = 1 - (1 - t) ** 3;
      shownRef.current = Math.round(from + (target - from) * eased);
      setShown(shownRef.current);
      if (t < 1) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [target, still]);

  return still ? target : shown;
}

export function MoneyHero({ centavos, className }: { centavos: number; className?: string }) {
  const { sign, whole, cents } = splitPeso(useCountUp(centavos));
  return (
    <p
      className={cx(
        'text-[56px] leading-none font-bold tracking-[-0.03em] tabular-nums lg:text-[72px]',
        className,
      )}
    >
      {/* Screen readers get the final figure, not the counting frames. */}
      <span className="sr-only">{formatPeso(centavos)}</span>
      <span aria-hidden className="flex flex-wrap">
        <span>
          {sign}₱{whole}
        </span>
        <span data-testid="money-cents" className="opacity-50">
          .{cents}
        </span>
      </span>
    </p>
  );
}
