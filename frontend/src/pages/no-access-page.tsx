import { useNavigate } from 'react-router';
import { EmptyState } from '../components/empty-state';

export function NoAccessPage() {
  const navigate = useNavigate();

  return (
    <>
      {/* Uppercase is styling only, so screen readers keep the sentence-case name. */}
      <h1 className="font-display text-[32px] font-bold tracking-[-0.03em] text-navy uppercase">
        No access
      </h1>
      <EmptyState
        message="Only admins can open this page."
        actionLabel="Go to dashboard"
        onAction={() => navigate('/')}
      />
    </>
  );
}
