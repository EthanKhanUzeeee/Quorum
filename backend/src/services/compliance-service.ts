import type { Db } from "../db/index.js";
import { computeChecklist, postDocuments, preDocuments } from "./project-status.js";
import { listComplianceProjects } from "./projects-service.js";
import { findCurrentTerm } from "./terms-service.js";

const columnLabels = {
  pre_docs: "Pre-event docs",
  to_audit: "To audit",
  signatures: "Signatures",
  post_docs: "Post-event",
  cleared: "Cleared",
} as const;
type Column = keyof typeof columnLabels;
type Project = Awaited<ReturnType<typeof listComplianceProjects>>[number];
type ProjectCard = Omit<Project, "documents" | "signatures" | "hasActiveReserve" | "hasConfirmedLiquidation" | "startPostEvent">;
type ComplianceCard = ProjectCard & {
  segments: { done: number; waiting: number; total: number };
  nextStep: string;
};

const documentLabels = { ...preDocuments, ...postDocuments };

function placement(project: Project) {
  const checklist = computeChecklist(project);
  const isPre = project.status === "draft" || project.status === "pre_event";
  const items = isPre ? checklist.pre : checklist.post;
  const missing = items.filter((item) => !item.done);
  const segments = { done: items.length - missing.length, waiting: missing.length, total: items.length };
  const stage = isPre ? "pre" : "post";
  const auditType = isPre ? "budget_proposal" : "liquidation_report";
  const pending = project.documents.find((doc) => doc.docType === auditType && doc.auditStatus === "pending")
    ?? project.documents.find((doc) => doc.auditStatus === "pending");
  const missingDoc = missing.find((item) => item.key.startsWith("doc:"));
  const missingAudit = missing.find((item) => item.key.startsWith("audit:"));
  const missingSignature = missing.find((item) => item.key.startsWith(`sig:${stage}:`));
  const signStep = missingSignature && `SIGN · ${missingSignature.label.replace(/ signature$/, "")}`;
  const auditStep = `AUDIT · ${documentLabels[auditType]}`;

  let column: Column;
  let nextStep: string;
  if (pending) {
    column = "to_audit";
    nextStep = `AUDIT · ${documentLabels[pending.docType]}`;
  } else if (isPre && missingDoc) {
    column = "pre_docs";
    nextStep = `UPLOAD · ${missingDoc.label}`;
  } else if (project.status !== "cleared" && !missingDoc && !missingAudit && signStep) {
    column = "signatures";
    nextStep = signStep;
  } else if (project.status === "cleared") {
    column = "cleared";
    nextStep = "CLEARED";
  } else if (isPre) {
    column = "pre_docs";
    nextStep = auditStep;
  } else {
    column = "post_docs";
    nextStep = missingDoc ? `UPLOAD · ${missingDoc.label}` : missingAudit ? auditStep : "CONFIRM · Liquidation";
  }
  return { column, segments, nextStep };
}

export async function getCompliance(db: Db, requestedTermId?: number) {
  const termId = requestedTermId ?? (await findCurrentTerm(db))?.id;
  const columns = (Object.keys(columnLabels) as Column[]).map((key) => ({
    key, label: columnLabels[key], projects: [] as ComplianceCard[],
  }));
  if (termId !== undefined) {
    const byKey = new Map(columns.map((column) => [column.key, column]));
    const projects = await listComplianceProjects(db, termId);
    for (const project of projects) {
      const { column, segments, nextStep } = placement(project);
      const { id, title, term, venue, startsOn, endsOn, status, head, coHead, progress } = project;
      byKey.get(column)!.projects.push({
        id, title, term, venue, startsOn, endsOn, status, head, coHead, progress, segments, nextStep,
      });
    }
  }
  return { columns };
}
