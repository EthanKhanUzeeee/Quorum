import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { matchPath, useLocation, useNavigate, useSearchParams } from 'react-router';
import { useIsPhone } from '../features/dashboard/use-is-phone';

export type SectionId = 'dashboard' | 'ledger' | 'projects' | 'compliance';

/** The pages that share one scrolling page from 768px up, top to bottom. */
export const sectionIds: SectionId[] = ['dashboard', 'ledger', 'projects', 'compliance'];

export const sectionPaths: Record<SectionId, string> = {
  dashboard: '/',
  ledger: '/ledger',
  projects: '/projects',
  compliance: '/compliance',
};

export const isEntryPath = (pathname: string) => matchPath('/ledger/:entryId', pathname) !== null;

export function sectionAt(pathname: string): SectionId | null {
  if (isEntryPath(pathname)) return 'ledger';
  return sectionIds.find((id) => matchPath(sectionPaths[id], pathname)) ?? null;
}

type Searches = Partial<Record<SectionId, string>>;

export type SectionStore = {
  searches: Searches;
  remember: (id: SectionId, search: string) => void;
};

export const SectionStoreContext = createContext<SectionStore | null>(null);

/** Set around each stacked section; null on a page that stands on its own. */
export const SectionContext = createContext<SectionId | null>(null);

/**
 * The sections share one address bar, so the URL holds the filters of the section in view and the
 * others are kept here. Without this, one section's `q` or `termId` would filter another.
 */
export function useSectionStore(): SectionStore {
  const { pathname, search } = useLocation();
  const [searches, setSearches] = useState<Searches>({});
  const current = sectionAt(pathname);
  if (current && (searches[current] ?? '') !== search) {
    setSearches({ ...searches, [current]: search });
  }
  const remember = useCallback(
    (id: SectionId, next: string) => setSearches((before) => ({ ...before, [id]: next })),
    [],
  );
  return useMemo(() => ({ searches, remember }), [searches, remember]);
}

/**
 * Where a link to a section goes: the page, with the filters that section already has. Phones show
 * one page at a time and their links stay bare.
 */
export function useSectionTo() {
  const store = useContext(SectionStoreContext);
  const phone = useIsPhone();
  return useCallback(
    (pathname: string) => {
      const id = sectionAt(pathname);
      return { pathname, search: (!phone && id && store?.searches[id]) || '' };
    },
    [store, phone],
  );
}

/** The query string that belongs to the surrounding section, or the URL's on a page of its own. */
export function useSectionSearch(): string {
  const id = useContext(SectionContext);
  const store = useContext(SectionStoreContext);
  const { pathname, search } = useLocation();
  if (!id || !store || sectionAt(pathname) === id) return search;
  return store.searches[id] ?? '';
}

/** `useSearchParams` for one section. Changes always replace the history entry. */
export function useSectionSearchParams() {
  const id = useContext(SectionContext);
  const store = useContext(SectionStoreContext);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [, setParams] = useSearchParams();
  const search = useSectionSearch();

  function replaceParams(next: URLSearchParams | Record<string, string>) {
    if (!id || !store) {
      setParams(next, { replace: true });
      return;
    }
    const query = new URLSearchParams(next).toString();
    const nextSearch = query && `?${query}`;
    if (sectionAt(pathname) === id) {
      void navigate({ pathname, search: nextSearch }, { replace: true });
    } else {
      // A section that is only partly on screen must not take over the address.
      store.remember(id, nextSearch);
    }
  }

  return [new URLSearchParams(search), replaceParams] as const;
}
