import { useLayoutEffect, useRef, useState, type ComponentType } from 'react';
import { Outlet } from 'react-router';
import { useIsPhone } from '../features/dashboard/use-is-phone';
import { SectionContext, sectionIds, type SectionId } from '../lib/section';
import { CompliancePage } from '../pages/compliance-page';
import { DashboardPage } from '../pages/dashboard-page';
import { LedgerPage } from '../pages/ledger-page';
import { ProjectsPage } from '../pages/projects-page';
import { sectionElementId, useSectionScroll } from './use-section-scroll';

const sections: Record<SectionId, { label: string; Page: ComponentType }> = {
  dashboard: { label: 'Dashboard', Page: DashboardPage },
  ledger: { label: 'Ledger', Page: LedgerPage },
  projects: { label: 'Projects', Page: ProjectsPage },
  compliance: { label: 'Compliance', Page: CompliancePage },
};

function OnePage() {
  const pageRef = useRef<HTMLDivElement>(null);
  useSectionScroll(pageRef);
  return (
    // Cancels main's vertical padding, so each section starts right under the top bar.
    <div ref={pageRef} className="md:-my-8">
      <h1 className="sr-only">Quorum</h1>
      {sectionIds.map((id) => {
        const { label, Page } = sections[id];
        return (
          <SectionContext key={id} value={id}>
            <section
              id={sectionElementId(id)}
              aria-label={label}
              // A picked pill or the logo moves focus here, so reading and Tab carry on from it.
              tabIndex={-1}
              className="min-h-[calc(100dvh-4rem)] py-8 outline-none"
            >
              <Page />
            </section>
          </SectionContext>
        );
      })}
    </div>
  );
}

/** The layout for this width, kept while a dialog is open: switching remounts what it holds. */
function useSteadyIsPhone(): boolean {
  const phone = useIsPhone();
  const [shown, setShown] = useState(phone);
  useLayoutEffect(() => {
    if (phone === shown) return;
    const apply = () => {
      if (!document.querySelector('[aria-modal="true"]')) setShown(phone);
    };
    const observer = new MutationObserver(apply);
    observer.observe(document.body, { childList: true, subtree: true });
    apply();
    return () => observer.disconnect();
  }, [phone, shown]);
  return shown;
}

/**
 * Phones get one page per route, rendered by the Outlet. From 768px up the four pages are one
 * long page, which stays mounted while the address moves between them.
 */
export function HomeSections() {
  return useSteadyIsPhone() ? <Outlet /> : <OnePage />;
}
