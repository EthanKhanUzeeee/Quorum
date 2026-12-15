import { isProjectHead } from '../../lib/permissions';
import type { ProjectCard, User } from '../../lib/types';

/** True when I head the project and its current stage still waits on documents or signatures. */
export function needsMyAction(user: Pick<User, 'id'>, project: ProjectCard): boolean {
  if (!isProjectHead(user, project)) return false;
  const { status, endsOn, startsOn, progress } = project;
  if (status === 'draft' || status === 'pre_event') {
    return progress.preDocs < progress.preDocsTotal || progress.signaturesPre < 3;
  }
  if (status === 'post_event') {
    return progress.postDocs < progress.postDocsTotal || progress.signaturesPost < 3;
  }
  // An approved project asks for nothing until its event is over.
  const lastDay = endsOn ?? startsOn;
  // en-CA writes the local date as YYYY-MM-DD, the same shape the API sends.
  return (
    status === 'approved' && lastDay !== null && lastDay < new Date().toLocaleDateString('en-CA')
  );
}
