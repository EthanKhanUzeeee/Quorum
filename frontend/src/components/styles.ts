/** Hover colors stay with each component; press, focus and disabled are the same everywhere. */
export const interactive =
  'cursor-pointer transition duration-150 ease-out motion-reduce:transition-none enabled:active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue disabled:cursor-not-allowed disabled:opacity-40';

/** Keeps a 32px control at a 44px tap target. */
export const tapArea =
  'relative after:absolute after:inset-x-0 after:top-1/2 after:h-11 after:-translate-y-1/2';

export const fieldControl = `${interactive} w-full rounded-xl border border-line bg-surface px-3 text-base text-ink placeholder:text-ink/50 enabled:hover:border-ink/50 aria-invalid:border-wait`;

export const monoLabel = 'font-mono text-xs uppercase tracking-[0.08em]';

export function cx(...classes: (string | false | null | undefined)[]): string {
  return classes.filter(Boolean).join(' ');
}

// Whole-row tint for ledger entries; green and red stay reserved for money in and out.
export const ledgerRowTint = {
  addition: 'bg-add-tint hover:brightness-95',
  deduction: 'bg-deduct-tint hover:brightness-95',
} as const;
