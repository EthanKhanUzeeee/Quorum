import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router';
import { Skeleton } from './components/skeleton';

// The DEV check is replaced at build time, so the gallery is left out of production bundles.
const UiGalleryPage = import.meta.env.DEV
  ? lazy(() => import('./pages/ui-gallery-page').then((page) => ({ default: page.UiGalleryPage })))
  : null;

function Home() {
  return (
    <main className="p-4 md:p-8">
      <h1 className="text-[32px] font-bold tracking-[-0.03em] text-navy">OrgTrack</h1>
    </main>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        {UiGalleryPage && (
          <Route
            path="/_ui"
            element={
              <Suspense fallback={<Skeleton shape="card" />}>
                <UiGalleryPage />
              </Suspense>
            }
          />
        )}
        <Route path="*" element={<Home />} />
      </Routes>
    </BrowserRouter>
  );
}
