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
}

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
  };
}

export async function findActiveUser(db: Db, id: number): Promise<User | null> {
  const { rows } = await db.query<UserRow>(
    `SELECT ${userColumns} FROM users WHERE id = $1 AND active`,
    [id],
  );
  return rows[0] ? toUser(rows[0]) : null;
}

export async function recordSignIn(
  db: Db,
  email: string,
  adminEmails: ReadonlySet<string>,
  google?: { sub: string; name?: string },
): Promise<User> {
  const normalizedEmail = email.toLowerCase();
  if (!/^[^@\s]+@(my\.xu\.edu\.ph|xu\.edu\.ph)$/.test(normalizedEmail)) {
    throw new AppError(
      403,
      "WRONG_DOMAIN",
      "Use your XU email address to sign in",
    );
  }

  try {
    return await db.tx(async (tx) => {
      if (adminEmails.has(normalizedEmail)) {
        await tx.query(
          `INSERT INTO users (email, roles)
           SELECT $1::text, ARRAY['admin', 'officer']
           WHERE NOT EXISTS (SELECT 1 FROM users WHERE email = $1)
           ON CONFLICT (email) DO NOTHING`,
          [normalizedEmail],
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
