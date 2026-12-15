import { Link } from 'react-router';
import { EmptyState } from '../../components/empty-state';
import { cx, interactive } from '../../components/styles';
import { useAuth } from '../../lib/auth';
import { isAdmin } from '../../lib/permissions';

export function NoCurrentTerm() {
  const { user } = useAuth();
  return (
    <div className="flex flex-col items-center">
      <EmptyState message="No current term" />
      {user && isAdmin(user) && (
        <Link
          to="/admin/terms"
          className={cx(
            '-mt-8 mb-4 inline-flex h-11 items-center rounded-xl bg-blue px-4 text-base font-semibold text-on-accent hover:bg-blue-strong active:scale-[0.98]',
            interactive,
          )}
        >
          Create term
        </Link>
      )}
    </div>
  );
}
