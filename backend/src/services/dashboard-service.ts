import type { Db } from "../db/index.js";
import { getCompliance } from "./compliance-service.js";
import { getLedgerSummary, listLedgerEntries } from "./ledger-service.js";
import type { ProjectStatus } from "./project-status.js";
import { listProjects } from "./projects-service.js";
import { findCurrentTerm } from "./terms-service.js";

const manilaDate = new Intl.DateTimeFormat("en", {
  timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit",
});

export async function getDashboard(db: Db, userId: number) {
  const { year, month, day } = Object.fromEntries(
    manilaDate.formatToParts(new Date()).map(({ type, value }) => [type, value]),
  );
  const today = `${year}-${month}-${day}`;
  const [currentTerm, summary, { items: recentEntries }, { items: projects }] = await Promise.all([
    findCurrentTerm(db),
    getLedgerSummary(db),
    listLedgerEntries(db, { page: 1, pageSize: 5 }),
    // The internal service accepts a larger limit than the public paginated route.
    listProjects(db, { page: 1, pageSize: 2147483647 }),
  ]);

  const projectsByStatus: Record<ProjectStatus, number> = {
    draft: 0, pre_event: 0, approved: 0, post_event: 0, cleared: 0, cancelled: 0,
  };
  for (const project of projects) {
    if (project.term.id === currentTerm?.id) projectsByStatus[project.status]++;
  }

  const columns = currentTerm ? (await getCompliance(db, currentTerm.id)).columns : [];
  const toAuditCount = columns.find(({ key }) => key === "to_audit")?.projects.length ?? 0;
  const signatureProjects = columns.find(({ key }) => key === "signatures")?.projects ?? [];
  const missingSignatures = signatureProjects.reduce((total, { status, progress }) => {
    const signed = status === "draft" || status === "pre_event"
      ? progress.signaturesPre
      : progress.signaturesPost;
    return total + (3 - signed);
  }, 0);
  const myProjects = projects.filter(({ status, head, coHead }) =>
    status !== "cleared" && status !== "cancelled" && (head?.id === userId || coHead?.id === userId),
  );
  const upcoming = projects
    .filter((project) => project.startsOn !== null && project.startsOn >= today)
    .reverse()
    .slice(0, 5);

  return { summary, currentTerm, projectsByStatus, toAuditCount, missingSignatures, recentEntries, myProjects, upcoming };
}
