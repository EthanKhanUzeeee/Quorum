import type { Request, Response } from "express";
import { z } from "zod";
import type { Db } from "../db/index.js";
import { listEditLogs } from "../services/edit-log-service.js";
import { projectStatuses } from "../services/project-status.js";
import {
  cancelProject,
  createProject,
  getProject,
  listProjects,
  startPostEvent,
  updateProject,
  updateProjectHeads,
} from "../services/projects-service.js";

const positiveId = z.number().int().min(1).max(2147483647);
const queryInteger = z.string().transform(Number);
const queryId = queryInteger.pipe(positiveId);
const projectId = z.object({ id: queryId });
const pagination = z.object({
  page: queryId.optional().transform((value) => value ?? 1),
  pageSize: queryInteger.pipe(z.number().int().min(1).max(100))
    .optional().transform((value) => value ?? 25),
});
const projectFilters = pagination.extend({
  termId: queryId.optional(),
  status: z.string().transform((value) => value.split(",").map((status) => status.trim()))
    .pipe(z.array(z.enum(projectStatuses))).optional(),
  q: z.string().optional(),
  headId: queryId.optional(),
});

const projectFields = z.object({
  title: z.string().min(1),
  description: z.string().optional(),
  venue: z.string().optional(),
  startsOn: z.string().date().nullable().optional(),
  endsOn: z.string().date().nullable().optional(),
});
const heads = z.object({ headId: positiveId.nullable(), coHeadId: positiveId.nullable() });
const cancellation = z.object({
  reason: z.string().refine((value) => value.trim().length > 0, "Required"),
});
const newProject = projectFields.extend({ ...heads.partial().shape, termId: positiveId.optional() });
const projectChanges = projectFields.partial().extend({
  executionNotes: z.string().optional(),
  budgetGapNotes: z.string().optional(),
});

export async function getProjects(db: Db, req: Request, res: Response) {
  res.json(await listProjects(db, projectFilters.parse(req.query)));
}

export async function postProject(db: Db, req: Request, res: Response) {
  res.status(201).json(await createProject(db, req.user!, newProject.parse(req.body)));
}

export async function getProjectDetail(db: Db, req: Request, res: Response) {
  const { id } = projectId.parse(req.params);
  res.json(await getProject(db, id, req.user!));
}

export async function patchProject(db: Db, req: Request, res: Response) {
  const { id } = projectId.parse(req.params);
  res.json(await updateProject(db, id, req.user!, projectChanges.parse(req.body)));
}

export async function patchProjectHeads(db: Db, req: Request, res: Response) {
  const { id } = projectId.parse(req.params);
  res.json(await updateProjectHeads(db, id, req.user!, heads.parse(req.body)));
}

export async function postStartPostEvent(db: Db, req: Request, res: Response) {
  const { id } = projectId.parse(req.params);
  z.object({}).parse(req.body ?? {});
  res.json(await startPostEvent(db, id, req.user!));
}

export async function postCancelProject(db: Db, req: Request, res: Response) {
  const { id } = projectId.parse(req.params);
  const { reason } = cancellation.parse(req.body);
  res.json(await cancelProject(db, id, req.user!, reason));
}

export async function getEditLogs(db: Db, req: Request, res: Response) {
  const { id } = projectId.parse(req.params);
  res.json(await listEditLogs(db, id, pagination.parse(req.query)));
}
