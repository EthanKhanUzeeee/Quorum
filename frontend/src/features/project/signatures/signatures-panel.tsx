import { Check } from 'lucide-react';
import { useId, useState } from 'react';
import { Button } from '../../../components/button';
import { Card } from '../../../components/card';
import { cx, monoLabel } from '../../../components/styles';
import type { Signatory, Signature, Stage } from '../../../lib/types';
import { formatDate } from '../../ledger/format';
import { FileLink } from '../documents/file-details';
import type { ProjectWithFiles } from '../documents/types';
import { SaveError } from '../overview/save-error';
import { useUndoSignature } from './api';
import { LogSignatureDialog } from './log-signature-dialog';

const signatories: [Signatory, string][] = [
  ['president', 'President'],
  ['moderator', 'Moderator'],
  ['osa_coordinator', 'OSA-SACDEV Coordinator'],
];

function SignatureRow({
  project,
  stage,
  signatory,
  name,
  signature,
}: {
  project: ProjectWithFiles;
  stage: Stage;
  signatory: Signatory;
  name: string;
  signature: Signature | undefined;
}) {
  const slot = { projectId: project.id, stage, signatory };
  const undo = useUndoSignature(slot);
  const [logging, setLogging] = useState(false);
  // A cancelled project offers no changes, and a cleared one keeps its sign-offs.
  const canChange =
    project.canEdit && project.status !== 'cancelled' && project.status !== 'cleared';

  return (
    <li className="flex flex-col gap-2 border-t border-line py-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span aria-hidden className="flex h-6 w-5 shrink-0 items-center justify-center">
            {signature ? (
              <Check size={20} strokeWidth={1.5} className="text-navy" />
            ) : (
              <span className="h-2 w-2 rounded-full bg-wait" />
            )}
          </span>
          <div className="min-w-0">
            <p className={cx('text-base', !signature && 'font-semibold')}>{name}</p>
            <p className="text-sm break-words text-ink/70">
              {signature ? (
                <>
                  <span className="font-mono tabular-nums">{formatDate(signature.signedOn)}</span>
                  {` · logged by ${signature.loggedBy.name}`}
                </>
              ) : (
                'Not signed'
              )}
            </p>
          </div>
        </div>
        <div className="ml-auto flex items-center gap-2">
          {signature?.photo && (
            <FileLink href={signature.photo.url} label="Photo" context={`of ${name} signature`} />
          )}
          {canChange && signature && (
            <Button variant="ghost" busy={undo.isPending} onClick={() => undo.mutate()}>
              Undo <span className="sr-only">{name} signature</span>
            </Button>
          )}
          {canChange && !signature && (
            <Button variant="secondary" onClick={() => setLogging(true)}>
              Log signature <span className="sr-only">for {name}</span>
            </Button>
          )}
        </div>
      </div>
      <SaveError what="Signature not removed" error={undo.error} />
      {logging && (
        <LogSignatureDialog slot={slot} signatoryName={name} onClose={() => setLogging(false)} />
      )}
    </li>
  );
}

/** The three sign-offs of one package. */
export function SignaturesPanel({
  project,
  stage,
  title,
}: {
  project: ProjectWithFiles;
  stage: Stage;
  title: string;
}) {
  const titleId = useId();
  return (
    <Card role="group" aria-labelledby={titleId} className="flex flex-col gap-3">
      <h3 id={titleId} className={cx(monoLabel, 'text-ink/60')}>
        {title}
      </h3>
      <ul className="flex flex-col">
        {signatories.map(([signatory, name]) => (
          <SignatureRow
            key={signatory}
            project={project}
            stage={stage}
            signatory={signatory}
            name={name}
            signature={project.signatures.find(
              (item) => item.package === stage && item.signatory === signatory,
            )}
          />
        ))}
      </ul>
    </Card>
  );
}
