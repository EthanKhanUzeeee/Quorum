import { EmptyState } from '../components/empty-state';

/** Stands in for a screen until its ticket lands. */
export function PlaceholderPage({ title }: { title: string }) {
  return (
    <>
      {/* On phones the top bar already shows the title. */}
      <h1 className="font-display text-[32px] font-bold tracking-[-0.03em] text-navy max-md:sr-only">
        {title}
      </h1>
      <EmptyState message="This screen is not built yet." />
    </>
  );
}
