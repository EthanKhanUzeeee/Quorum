import type { KeyboardEvent } from 'react';
import { cx, interactive } from './styles';

export type PillTab<T extends string> = { id: T; label: string; disabled?: boolean };

export type PillTabsProps<T extends string> = {
  tabs: PillTab<T>[];
  value: T;
  onChange: (id: T) => void;
  label: string;
  className?: string;
};

export function PillTabs<T extends string>({
  tabs,
  value,
  onChange,
  label,
  className,
}: PillTabsProps<T>) {
  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const enabled = tabs.filter((tab) => !tab.disabled);
    const index = enabled.findIndex((tab) => tab.id === value);
    const targets: Record<string, number> = {
      ArrowRight: index + 1,
      ArrowLeft: index - 1,
      Home: 0,
      End: enabled.length - 1,
    };
    if (!(event.key in targets) || enabled.length === 0) return;
    event.preventDefault();
    const next = enabled[(targets[event.key] + enabled.length) % enabled.length];
    onChange(next.id);
    event.currentTarget.querySelector<HTMLElement>(`[data-tab="${next.id}"]`)?.focus();
  }

  return (
    <div
      role="tablist"
      aria-label={label}
      onKeyDown={handleKeyDown}
      // The padding leaves room for the focus ring inside the scroll container.
      // The bar is hidden because it reads as a broken underline on narrow screens.
      className={cx(
        'flex gap-2 overflow-x-auto p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
        className,
      )}
    >
      {tabs.map((tab) => {
        const selected = tab.id === value;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            data-tab={tab.id}
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            disabled={tab.disabled}
            onClick={() => onChange(tab.id)}
            className={cx(
              'h-11 shrink-0 rounded-full px-3 text-sm sm:px-4',
              selected
                ? 'bg-blue text-on-accent enabled:hover:bg-blue-strong'
                : 'text-ink enabled:hover:bg-ice',
              interactive,
            )}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
