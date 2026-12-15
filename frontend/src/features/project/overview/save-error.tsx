import { InlineError } from '../../../components/inline-error';

/** A failed write: what did not happen, then the server's reason (e.g. a 409 conflict). */
export function SaveError({ what, error }: { what: string; error: Error | null }) {
  if (!error) return null;
  return (
    <div>
      <InlineError what={what} />
      <p className="text-sm text-ink/70">{error.message}</p>
    </div>
  );
}
