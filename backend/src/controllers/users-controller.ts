import type { Request, Response } from "express";
import { z } from "zod";
import type { Db } from "../db/index.js";
import {
  createUser,
  listUserOptions,
  listUsers,
  updateUser,
} from "../services/users-service.js";

const role = z.enum(["admin", "treasurer", "officer", "member"]);
const roles = z.array(role).min(1);
const positiveId = z.number().int().min(1).max(2147483647);
const userId = z.object({ id: z.coerce.number().pipe(positiveId) });
const userFields = {
  name: z.string().optional(),
  joinedTermId: positiveId.nullable().optional(),
};
const newUser = z.object({ ...userFields, email: z.string(), roles });
const userChanges = z.object({
  ...userFields,
  roles: roles.optional(),
  active: z.boolean().optional(),
});
const userFilters = z.object({
  q: z.string().optional(),
  role: role.optional(),
  active: z
    .enum(["true", "false"])
    .transform((value) => value === "true")
    .optional(),
  page: z.coerce.number().int().min(1).max(2147483647).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

export async function getUsers(db: Db, req: Request, res: Response) {
  res.json(await listUsers(db, userFilters.parse(req.query)));
}

export async function getUserOptions(db: Db, res: Response) {
  res.json(await listUserOptions(db));
}

export async function postUser(
  db: Db,
  actorId: number,
  req: Request,
  res: Response,
) {
  res.status(201).json(await createUser(db, actorId, newUser.parse(req.body)));
}

export async function patchUser(db: Db, req: Request, res: Response) {
  const { id } = userId.parse(req.params);
  res.json(await updateUser(db, id, userChanges.parse(req.body)));
}
