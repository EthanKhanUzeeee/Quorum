import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import { useLocation, useNavigate, useNavigationType, type Location } from 'react-router';
import {
  isEntryPath,
  sectionAt,
  sectionIds,
  sectionPaths,
  useSectionTo,
  type SectionId,
} from '../lib/section';

/** Height of the desktop top bar, in px (h-16). */
const BAR = 64;
/** How long the page stays on a section after the last scroll or load before following again. */
const SETTLE_MS = 1000;
/** How far, in px, a section may sit from where it was sent and still count as there. */
const SLACK = 20;

export const sectionElementId = (id: SectionId) => `section-${id}`;

/** `jump` scrolls on a replace; `focus` also moves focus, for a picked pill or the logo. */
type NavState = { jump?: boolean; focus?: boolean; fromList?: boolean } | null;

function scrollToSection(id: SectionId, behavior: ScrollBehavior) {
  document.getElementById(sectionElementId(id))?.scrollIntoView({ block: 'start', behavior });
}

/** A section's distance from the top of the window, or null while nothing is laid out. */
function topOf(id: SectionId): number | null {
  const box = document.getElementById(sectionElementId(id))?.getBoundingClientRect();
  return box?.height ? box.top : null;
}

/** The last section whose top has passed the middle of the screen. */
function sectionInView(): SectionId | null {
  const line = BAR + (window.innerHeight - BAR) / 2;
  let shown: SectionId | null = null;
  for (const id of sectionIds) {
    const top = topOf(id);
    if (top !== null && (shown === null || top <= line)) shown = id;
  }
  return shown;
}

/**
 * Keeps the URL and the scroll position of the one-page layout in step: an address that is opened
 * or clicked scrolls to its section, and scrolling by hand rewrites the address.
 */
export function useSectionScroll(pageRef: RefObject<HTMLElement | null>) {
  const location = useLocation();
  const navigationType = useNavigationType();
  const navigate = useNavigate();
  const sectionTo = useSectionTo();
  const queryClient = useQueryClient();
  const previous = useRef<Location | null>(null);
  /** The section being scrolled to; the address is not rewritten while there is one. */
  const held = useRef<SectionId | null>(null);
  /** Where the held section's top came to rest; moving from there is the reader scrolling. */
  const arrivedAt = useRef<number | null>(null);
  const followRef = useRef(() => {});
  const timer = useRef(0);

  const release = useCallback(() => {
    window.clearTimeout(timer.current);
    held.current = null;
  }, []);

  const noteArrival = useCallback((id: SectionId) => {
    const top = topOf(id);
    if (top !== null && Math.abs(top - BAR) <= SLACK) arrivedAt.current = top;
  }, []);

  const releaseSoon = useCallback(() => {
    const wait = () => {
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => {
        // Sections above may still grow while their data loads.
        if (queryClient.isFetching()) {
          wait();
          return;
        }
        release();
        // A scrollbar drag during the hold sends no input event, so look once now.
        followRef.current();
      }, SETTLE_MS);
    };
    wait();
  }, [queryClient, release]);

  // Leaving for a page of its own: it must not open scrolled halfway down.
  useLayoutEffect(() => {
    const restoration = window.history.scrollRestoration;
    window.history.scrollRestoration = 'manual';
    return () => {
      window.history.scrollRestoration = restoration;
      window.clearTimeout(timer.current);
      window.scrollTo(0, 0);
    };
  }, []);

  useEffect(() => {
    const before = previous.current;
    previous.current = location;
    const current = sectionAt(location.pathname);
    if (!current) return;
    const state = location.state as NavState;
    // The same key twice is React re-running the effect on mount, not a navigation.
    const first = !before || before.key === location.key;
    if (!first) {
      // An entry opened from a list, and closed again, lies over a page that has not moved.
      if (navigationType !== 'POP' && state?.fromList) return;
      const beforeState = before.state as NavState;
      if (navigationType === 'POP' && isEntryPath(before.pathname) && beforeState?.fromList) {
        // After a reload under the drawer, the page is no longer where Close should return to.
        const shown = sectionInView();
        if (!shown || shown === current) return;
      }
      // Links push. Replacing is for filters and for following the scroll, unless it says jump.
      const asked = navigationType === 'PUSH' || state?.jump === true;
      const changed = sectionAt(before.pathname) !== current;
      if (navigationType === 'POP' ? !changed : !asked) return;
    }
    const smooth =
      !first &&
      navigationType !== 'POP' &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    held.current = current;
    arrivedAt.current = null;
    scrollToSection(current, smooth ? 'smooth' : 'auto');
    noteArrival(current);
    releaseSoon();
    if (state?.focus && navigationType !== 'POP') {
      document.getElementById(sectionElementId(current))?.focus({ preventScroll: true });
    }
    // The router keeps `location` the same object until there is a new history entry.
  }, [location, navigationType, noteArrival, releaseSoon]);

  useEffect(() => {
    const onInput = (event: Event) => {
      // A wheel step on the menu is cancelled there and does not scroll the page by hand.
      if (!event.defaultPrevented) release();
    };
    const events = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;
    for (const name of events) window.addEventListener(name, onInput, { passive: true });
    return () => {
      for (const name of events) window.removeEventListener(name, onInput);
    };
  }, [release]);

  useEffect(() => {
    followRef.current = () => {
      // The page under an open drawer or dialog keeps its address; a new one would close it.
      if (isEntryPath(location.pathname) || document.querySelector('[aria-modal="true"]')) return;
      const shown = sectionInView();
      if (!shown || shown === sectionAt(location.pathname)) return;
      void navigate(sectionTo(sectionPaths[shown]), { replace: true });
    };
    const onScroll = () => {
      const id = held.current;
      if (id) {
        const top = topOf(id);
        const rest = arrivedAt.current;
        if (top === null || rest === null || Math.abs(top - rest) <= SLACK) {
          noteArrival(id);
          releaseSoon();
          return;
        }
        release();
      }
      followRef.current();
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [location.pathname, navigate, sectionTo, noteArrival, release, releaseSoon]);

  // Data arriving in the sections above would push the target out from under the reader.
  useEffect(() => {
    const page = pageRef.current;
    if (!page || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      if (held.current) scrollToSection(held.current, 'auto');
    });
    observer.observe(page);
    return () => observer.disconnect();
  }, [pageRef]);
}
