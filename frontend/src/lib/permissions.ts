// Mirrors backend/src/lib/permissions.ts. These only hide buttons; the server is what enforces.
import type { User, UserRef } from './types';

type WithRoles = Pick<User, 'roles'>;
type ProjectUser = Pick<User, 'id' | 'roles'>;
/** The API sends heads as UserRef objects (the backend helpers take ids). */
type ProjectHeads = { head: Pick<UserRef, 'id'> | null; coHead: Pick<UserRef, 'id'> | null };

export function isOfficerLevel(user: WithRoles): boolean {
  return user.roles.some((role) => role === 'admin' || role === 'treasurer' || role === 'officer');
}

export function isTreasurer(user: WithRoles): boolean {
  return user.roles.includes('treasurer');
}

export function isAdmin(user: WithRoles): boolean {
  return user.roles.includes('admin');
}

export function isProjectHead(user: Pick<User, 'id'>, project: ProjectHeads): boolean {
  return user.id === project.head?.id || user.id === project.coHead?.id;
}

export function canEditProject(user: ProjectUser, project: ProjectHeads): boolean {
  return isOfficerLevel(user) || isProjectHead(user, project);
}
