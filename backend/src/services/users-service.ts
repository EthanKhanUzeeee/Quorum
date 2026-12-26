import { z, ZodError } from "zod";
import type { Db } from "../db/index.js";
import { AppError } from "../lib/errors.js";
import type { Role } from "../lib/permissions.js";

export interface User {
  id: number;
  email: string;
  name: string;
  roles: Role[];
  joinedTermId: number | null;
  active: boolean;
  lastLoginAt: string | null;
  canSwitchRole: boolean;
}

interface UserFilters {
  q?: string;
  role?: Role;
  active?: boolean;
  page: number;
  pageSize: number;
}

interface UserChanges {
  name?: string;
  roles?: Role[];
  joinedTermId?: number | null;
  active?: boolean;
}

const xuEmail = /^[^@\s]+@(my\.xu\.edu\.ph|xu\.edu\.ph)$/;
const rosterEmail = z.object({
  email: z.string().toLowerCase().regex(xuEmail, "Use an XU email address"),
});

interface UserRow {
  id: number;
  email: string;
  name: string;
  roles: Role[];
  joined_term_id: number | null;
  active: boolean;
  last_login_at: Date | string | null;
}

const userColumns =
  "id, email, name, roles, joined_term_id, active, last_login_at";

// Set once when the app is created; toUser is the single place that reads it.
let roleSwitchEmails: ReadonlySet<string> = new Set();

let openRoleSwitch = false;

export function setRoleSwitchEmails(
  emails: ReadonlySet<string>,
  open = false,
) {
  roleSwitchEmails = emails;
  openRoleSwitch = open;
}

function toUser(row: UserRow): User {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    roles: row.roles,
    joinedTermId: row.joined_term_id,
    active: row.active,
    lastLoginAt:
      row.last_login_at === null
        ? null
        : new Date(row.last_login_at).toISOString(),
    canSwitchRole:
      row.active &&
      (openRoleSwitch || roleSwitchEmails.has(row.email.toLowerCase())),
  };
}

const switchedRoles: Record<"member" | "treasurer" | "officer" | "admin", Role[]> = {
  member: ["member"],
  treasurer: ["treasurer"],
  officer: ["officer"],
  admin: ["admin", "officer"],
};

// Changes only the caller own row; the id always comes from the session.
export async function switchOwnRole(
  db: Db,
  userId: number,
  role: keyof typeof switchedRoles,
): Promise<User> {
  const { rows } = await db.query<UserRow>(
    `UPDATE users SET roles = $2 WHERE id = $1 AND active RETURNING ${userColumns}`,
    [userId, switchedRoles[role]],
  );
  if (!rows[0]) throw new AppError(404, "NOT_FOUND", "User not found");
  return toUser(rows[0]);
}

export async function findActiveUser(db: Db, id: number): Promise<User | null> {
  const { rows } = await db.query<UserRow>(
    `SELECT ${userColumns} FROM users WHERE id = $1 AND active`,
    [id],
  );
  return rows[0] ? toUser(rows[0]) : null;
}

export async function listUsers(db: Db, filters: UserFilters) {
  const { q, role, active, page, pageSize } = filters;
  const { rows } = await db.query<{ total: number; items: UserRow[] }>(
    `WITH matching AS (
       SELECT ${userColumns} FROM users
       WHERE ($1::text IS NULL OR strpos(lower(name), lower($1)) > 0
                              OR strpos(email, lower($1)) > 0)
         AND ($2::text IS NULL OR $2 = ANY(roles))
         AND ($3::boolean IS NULL OR active = $3)
     ), page_rows AS (
       SELECT * FROM matching ORDER BY id LIMIT $4 OFFSET $5
     )
     SELECT (SELECT count(*)::int FROM matching) AS total,
            COALESCE(json_agg(page_rows ORDER BY id), '[]'::json) AS items
     FROM page_rows`,
    [q ?? null, role ?? null, active ?? null, pageSize, (page - 1) * pageSize],
  );
  return {
    items: rows[0].items.map(toUser),
    page,
    pageSize,
    total: rows[0].total,
  };
}

export async function listUserOptions(db: Db) {
  const { rows } = await db.query<Pick<User, "id" | "name" | "email">>(
    "SELECT id, name, email FROM users WHERE active ORDER BY name, id",
  );
  return rows;
}

export async function createUser(
  db: Db,
  actorId: number,
  input: Omit<UserChanges, "active"> & { email: string; roles: Role[] },
): Promise<User> {
  const { email } = rosterEmail.parse(input);

  try {
    const { rows } = await db.query<UserRow>(
      `INSERT INTO users (email, name, roles, joined_term_id, added_by)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (email) DO NOTHING
       RETURNING ${userColumns}`,
      [
        email,
        input.name ?? "",
        input.roles,
        input.joinedTermId ?? null,
        actorId,
      ],
    );
    if (!rows[0])
      throw new AppError(409, "CONFLICT", "Email already on roster");
    return toUser(rows[0]);
  } catch (error) {
    throw joinedTermError(error);
  }
}

export async function updateUser(
  db: Db,
  id: number,
  input: UserChanges,
): Promise<User> {
  try {
    return await db.tx(async (tx) => {
      // Roster edits can affect different rows while sharing the last-admin invariant.
      await tx.query("SELECT pg_advisory_xact_lock(2003, 1)");
      const { rows } = await tx.query<UserRow>(
        `SELECT ${userColumns} FROM users WHERE id = $1 FOR UPDATE`,
        [id],
      );
      const user = rows[0];
      if (!user) throw new AppError(404, "NOT_FOUND", "User not found");

      const active = input.active ?? user.active;
      const roles = input.roles ?? user.roles;
      if (
        user.active &&
        user.roles.includes("admin") &&
        (!active || !roles.includes("admin"))
      ) {
        const others = await tx.query(
          "SELECT id FROM users WHERE id <> $1 AND active AND 'admin' = ANY(roles) LIMIT 1",
          [id],
        );
        if (others.rows.length === 0) {
          throw new AppError(409, "CONFLICT", "Keep at least one admin");
        }
      }

      const updated = await tx.query<UserRow>(
        `UPDATE users
         SET name = COALESCE($2, name), roles = $3, active = $4,
             joined_term_id = CASE WHEN $5 THEN $6 ELSE joined_term_id END
         WHERE id = $1
         RETURNING ${userColumns}`,
        [
          id,
          input.name ?? null,
          roles,
          active,
          input.joinedTermId !== undefined,
          input.joinedTermId ?? null,
        ],
      );
      return toUser(updated.rows[0]);
    });
  } catch (error) {
    throw joinedTermError(error);
  }
}

function joinedTermError(error: unknown): unknown {
  if (
    error &&
    typeof error === "object" &&
    "constraint" in error &&
    error.constraint === "users_joined_term_id_fkey"
  ) {
    return new ZodError([
      {
        code: "custom",
        path: ["joinedTermId"],
        message: "Joined term does not exist",
      },
    ]);
  }
  return error;
}

export async function recordSignIn(
  db: Db,
  email: string,
  adminEmails: ReadonlySet<string>,
  google?: { sub: string; name?: string },
): Promise<User> {
  const normalizedEmail = email.toLowerCase();
  if (!xuEmail.test(normalizedEmail)) {
    throw new AppError(
      403,
      "WRONG_DOMAIN",
      "Use your XU email address to sign in",
    );
  }

  try {
    return await db.tx(async (tx) => {
      const isAdmin = adminEmails.has(normalizedEmail);
      // Dev login proves nothing about the caller, so it must never add members.
      if (isAdmin || google) {
        // A deactivated row already exists, so it is left alone and refused below.
        // ON CONFLICT covers two first sign-ins by one person arriving at once.
        await tx.query(
          `INSERT INTO users (email, roles)
           SELECT $1::text, $2::text[]
           WHERE NOT EXISTS (SELECT 1 FROM users WHERE email = $1)
           ON CONFLICT (email) DO NOTHING`,
          [normalizedEmail, isAdmin ? ["admin", "officer"] : ["member"]],
        );
      }

      const { rows } = await tx.query<{
        id: number;
        active: boolean;
        google_sub: string | null;
      }>(
        `SELECT id, active, google_sub FROM users WHERE email = $1 FOR UPDATE`,
        [normalizedEmail],
      );
      const user = rows[0];
      if (!user?.active) {
        throw new AppError(
          403,
          "NOT_ON_ROSTER",
          "Your email is not on the active roster",
        );
      }
      if (
        google &&
        user.google_sub !== null &&
        user.google_sub !== google.sub
      ) {
        throw new AppError(
          403,
          "FORBIDDEN",
          "This roster account is linked to another Google account",
        );
      }

      const updated = await tx.query<UserRow>(
        `UPDATE users
         SET google_sub = COALESCE(google_sub, $2),
             name = CASE WHEN name = '' THEN COALESCE($3, name) ELSE name END,
             last_login_at = now()
         WHERE id = $1
         RETURNING ${userColumns}`,
        [user.id, google?.sub ?? null, google?.name ?? null],
      );
      return toUser(updated.rows[0]);
    });
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === "23505" &&
      "constraint" in error &&
      error.constraint === "users_google_sub_key"
    ) {
      throw new AppError(
        403,
        "FORBIDDEN",
        "This Google account is linked to another roster account",
      );
    }
    throw error;
  }
}
