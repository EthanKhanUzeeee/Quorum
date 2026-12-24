import { useCallback, useEffect, useRef, useState } from 'react';

const STIFFNESS = 0.06;
const DAMPING = 0.45;
/** Folders per frame, so a fast scroll still shows every folder go by. */
const MAX_SPEED = 0.3;
/** How far the wanted folder may run ahead of the one on screen. */
const MAX_QUEUED = 3;

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * The one position all folders are drawn from. `target` is the folder wanted in front and
 * `position` glides toward it on a spring.
 */
export function useStackPosition(count: number, initial = 0) {
  const [target, setTarget] = useState(initial);
  const [position, setPosition] = useState(initial);
  const wanted = useRef(initial);
  const shown = useRef(initial);
  const speed = useRef(0);
  const frame = useRef(0);

  const glide = useCallback(() => {
    if (reducedMotion()) {
      cancelAnimationFrame(frame.current);
      frame.current = 0;
      shown.current = wanted.current;
      setPosition(shown.current);
      return;
    }
    if (frame.current) return;
    const tick = () => {
      const gap = wanted.current - shown.current;
      const next = speed.current * (1 - DAMPING) + gap * STIFFNESS;
      speed.current = Math.max(-MAX_SPEED, Math.min(MAX_SPEED, next));
      shown.current += speed.current;
      // Never past the wanted folder, so nothing bounces back.
      const done =
        Math.abs(wanted.current - shown.current) < 0.002 ||
        Math.sign(wanted.current - shown.current) !== Math.sign(gap);
      if (done) {
        shown.current = wanted.current;
        speed.current = 0;
      }
      setPosition(shown.current);
      frame.current = done ? 0 : requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
  }, []);

  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current);
      frame.current = 0;
    },
    [],
  );

  const goTo = useCallback(
    (index: number) => {
      wanted.current = Math.max(0, Math.min(count - 1, index));
      setTarget(wanted.current);
      glide();
    },
    [count, glide],
  );

  /** One folder forward (1) or back (-1). False at an end, so the input can go to the page. */
  const step = useCallback(
    (direction: 1 | -1) => {
      const next = wanted.current + direction;
      if (next < 0 || next >= count) return false;
      if (Math.abs(next - shown.current) <= MAX_QUEUED) goTo(next);
      return true;
    },
    [count, goTo],
  );

  const canStep = useCallback(
    (direction: 1 | -1) => wanted.current + direction >= 0 && wanted.current + direction < count,
    [count],
  );

  return { target, position, goTo, step, canStep };
}
