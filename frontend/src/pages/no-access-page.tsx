import { Link } from 'react-router';
import { cx, interactive } from '../components/styles';

export function NoAccessPage() {
  return (
    <div className="flex flex-col items-center gap-4 py-12 text-center">
      <h1 className="text-[32px] font-bold tracking-[-0.03em] text-navy">No access</h1>
      <p className="text-base text-ink/70">Only admins can open this page.</p>
      <Link
        to="/"
        className={cx(
          'inline-flex h-11 items-center rounded-xl bg-blue px-4 font-semibold text-surface hover:bg-navy active:scale-[0.98]',
          interactive,
        )}
      >
        Go to dashboard
      </Link>
    </div>
  );
}
