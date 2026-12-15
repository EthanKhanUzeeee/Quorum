import { Navigate, Outlet, useLocation } from 'react-router';
import { InlineError } from '../components/inline-error';
import { useAuth } from '../lib/auth';
import { isAdmin } from '../lib/permissions';
import { NoAccessPage } from '../pages/no-access-page';
import { Splash } from './splash';

export function RequireAuth() {
  const { status, retry } = useAuth();
  const location = useLocation();

  if (status === 'loading') return <Splash />;
  if (status === 'error') {
    return (
      <Splash>
        <InlineError what="Could not reach the server" onRetry={retry} />
      </Splash>
    );
  }
  if (status === 'signed-out') {
    return <Navigate to="/sign-in" replace state={{ from: location }} />;
  }
  return <Outlet />;
}

export function RequireAdmin() {
  const { user } = useAuth();
  return user && isAdmin(user) ? <Outlet /> : <NoAccessPage />;
}
