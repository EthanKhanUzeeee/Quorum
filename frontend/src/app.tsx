import { QueryClientProvider } from '@tanstack/react-query';
import { lazy, Suspense, useState } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router';
import { Skeleton } from './components/skeleton';
import { AppShell } from './layout/app-shell';
import { RequireAdmin, RequireAuth } from './layout/guards';
import { createQueryClient } from './lib/api';
import { AuthProvider } from './lib/auth';
import { AdminPage } from './pages/admin-page';
import { CompliancePage } from './pages/compliance-page';
import { LedgerPage } from './pages/ledger-page';
import { NotFoundPage } from './pages/not-found-page';
import { PlaceholderPage } from './pages/placeholder-page';
import { ProjectPage } from './pages/project-page';
import { ProjectsPage } from './pages/projects-page';
import { SignInPage } from './pages/sign-in-page';

// The DEV check is replaced at build time, so the gallery is left out of production bundles.
const UiGalleryPage = import.meta.env.DEV
  ? lazy(() => import('./pages/ui-gallery-page').then((page) => ({ default: page.UiGalleryPage })))
  : null;

export function AppRoutes() {
  return (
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
      <Route path="/sign-in" element={<SignInPage />} />
      <Route element={<RequireAuth />}>
        <Route element={<AppShell />}>
          <Route index element={<PlaceholderPage title="Dashboard" />} />
          {/* One route, so opening an entry does not remount the list behind the drawer. */}
          <Route path="ledger/:entryId?" element={<LedgerPage />} />
          <Route path="projects" element={<ProjectsPage />} />
          <Route path="projects/:projectId/*" element={<ProjectPage />} />
          <Route path="compliance" element={<CompliancePage />} />
          <Route element={<RequireAdmin />}>
            <Route path="admin/*" element={<AdminPage />} />
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
    </Routes>
  );
}

export function App() {
  const [queryClient] = useState(createQueryClient);
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
