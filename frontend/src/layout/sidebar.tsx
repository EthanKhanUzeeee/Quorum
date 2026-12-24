import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router';
import { cx } from '../components/styles';
import { isAdmin } from '../lib/permissions';
import { sectionAt } from '../lib/section';
import type { User } from '../lib/types';
import { navItems } from './nav-items';
import { NavWheel } from './nav-wheel';

/**
 * The menu wheel hidden at the right edge (768px and wider). It opens on hover, on keyboard focus,
 * and on a tap where there is no hover.
 */
export function Sidebar({ user }: { user: User }) {
  const dockRef = useRef<HTMLDivElement>(null);
  const pointer = useRef('mouse');
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [tapped, setTapped] = useState(false);
  const open = hovered || focused || tapped;
  const items = navItems.filter((item) => !item.adminOnly || isAdmin(user));

  const close = useCallback(() => {
    setHovered(false);
    setFocused(false);
    setTapped(false);
  }, []);

  // A section takes focus when picked; Admin has none, so let go of the pill or it stays open.
  const location = useLocation();
  useEffect(() => {
    const picked = (location.state as { focus?: boolean } | null)?.focus;
    const active = document.activeElement;
    if (!picked || sectionAt(location.pathname)) return;
    if (active instanceof HTMLElement && dockRef.current?.contains(active)) active.blur();
  }, [location]);

  useEffect(() => {
    if (!open) return;
    const dock = dockRef.current;
    const onKeyDown = (event: KeyboardEvent) => {
      // An open dialog or drawer takes Escape first.
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      const active = document.activeElement;
      // A focused pill must stay visible, so focus leaves with the wheel.
      if (active instanceof HTMLElement && dock?.contains(active)) active.blur();
      close();
    };
    const onPointerDown = (event: PointerEvent) => {
      if (!dock?.contains(event.target as Node)) setTapped(false);
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [open, close]);

  return (
    <div
      ref={dockRef}
      data-testid="wheel-dock"
      data-open={open}
      // A finger "enters" on touch and "leaves" on lift, so taps are handled on their own.
      onPointerEnter={(event) => {
        if (event.pointerType !== 'touch') setHovered(true);
      }}
      onPointerLeave={(event) => {
        if (event.pointerType !== 'touch') setHovered(false);
      }}
      onPointerDown={(event) => {
        pointer.current = event.pointerType;
      }}
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
      }}
      className={cx(
        'fixed top-1/2 right-0 z-40 hidden h-[min(480px,calc(100dvh-144px))] w-72 -translate-y-1/2 text-ink md:block',
        open ? 'pointer-events-auto' : 'pointer-events-none',
      )}
    >
      <NavWheel
        items={items}
        panelRef={dockRef}
        open={open}
        onRingClick={() => {
          if (pointer.current !== 'mouse') setTapped((before) => !before);
        }}
        onPick={() => setTapped(false)}
      />
    </div>
  );
}
