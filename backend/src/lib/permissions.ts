export type Role = "admin" | "treasurer" | "officer" | "member";

interface WithRoles {
  roles: readonly Role[];
}

interface ProjectHeads {
  headId: number | null;
  coHeadId: number | null;
}

interface ProjectUser extends WithRoles {
  id: number;
}

export function isOfficerLevel(user: WithRoles): boolean {
  return user.roles.some(
    (role) => role === "admin" || role === "treasurer" || role === "officer",
  );
}

export function isTreasurer(user: WithRoles): boolean {
  return user.roles.includes("treasurer");
}

export function isAdmin(user: WithRoles): boolean {
  return user.roles.includes("admin");
}

export function isProjectHead(
  user: { id: number },
  project: ProjectHeads,
): boolean {
  return user.id === project.headId || user.id === project.coHeadId;
}

export function canEditProject(
  user: ProjectUser,
  project: ProjectHeads,
): boolean {
  return isOfficerLevel(user) || isProjectHead(user, project);
}

export function canReadFile(
  user: ProjectUser & { active: boolean },
  {
    docType,
    project,
  }: { docType: string | null; project: ProjectHeads | null },
): boolean {
  return (
    user.active &&
    (docType !== "student_agreement" ||
      isOfficerLevel(user) ||
      (project !== null && isProjectHead(user, project)))
  );
}
