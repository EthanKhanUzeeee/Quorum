import { config as loadDotenv } from "dotenv";
import { z } from "zod";

const emptyAsUndefined = (value: unknown) => (value === "" ? undefined : value);
const optionalText = z.preprocess(emptyAsUndefined, z.string().min(1).optional());

const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce.number().int().min(1).max(65535).default(3001),
    DATABASE_URL: z.preprocess(
      emptyAsUndefined,
      z.url({ protocol: /^postgres(?:ql)?$/ }).optional(),
    ),
    PGLITE_DIR: z.string().min(1).default("./.data/pglite"),
    SESSION_SECRET: z.string().min(1).default("change-me"),
    GOOGLE_CLIENT_ID: optionalText,
    ADMIN_EMAILS: z
      .string()
      .default("")
      .transform((value) =>
        value.trim() ? value.split(",").map((email) => email.trim().toLowerCase()) : [],
      )
      .pipe(z.array(z.email())),
    ROLE_SWITCH_EMAILS: z
      .string()
      .default("")
      .transform((value) =>
        value.trim() ? value.split(",").map((email) => email.trim().toLowerCase()) : [],
      )
      .pipe(z.array(z.email())),
    OPEN_ROLE_SWITCH: z
      .enum(["true", "false"])
      .default("false")
      .transform((value) => value === "true"),
    DEV_LOGIN: z
      .enum(["true", "false"])
      .default("false")
      .transform((value) => value === "true"),
    FRONTEND_ORIGIN: z
      .url({ protocol: /^https?$/ })
      .refine((value) => {
        if (!URL.canParse(value)) return false;
        const url = new URL(value);
        return url.pathname === "/" && !url.search && !url.hash && !url.username && !url.password;
      }, "Expected an HTTP(S) origin without a path, query, or credentials")
      .default("http://localhost:5174")
      .transform((value) => new URL(value).origin),
    STORAGE_DRIVER: z.enum(["local", "r2"]).default("local"),
    UPLOAD_DIR: z.string().min(1).default("./uploads"),
    R2_ACCOUNT_ID: optionalText,
    R2_ACCESS_KEY_ID: optionalText,
    R2_SECRET_ACCESS_KEY: optionalText,
    R2_BUCKET: z.string().min(1).default("quorum-files"),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV === "production" && env.SESSION_SECRET.length < 32) {
      ctx.addIssue({
        code: "custom",
        path: ["SESSION_SECRET"],
        message: "Must have at least 32 characters in production",
      });
    }
    if (env.STORAGE_DRIVER === "r2") {
      for (const key of ["R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY"] as const) {
        if (!env[key]) {
          ctx.addIssue({ code: "custom", path: [key], message: "Required when STORAGE_DRIVER=r2" });
        }
      }
    }
  })
  .transform((env) => ({ ...env, DEV_LOGIN: env.NODE_ENV !== "production" && env.DEV_LOGIN }));

export type Config = z.infer<typeof envSchema>;

export function readConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const result = envSchema.safeParse(env);
  if (!result.success) {
    const issues = result.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("\n");
    throw new Error(`Invalid backend configuration:\n${issues}`);
  }
  return result.data;
}

export function loadConfig(): Config {
  loadDotenv({ quiet: true });
  return readConfig();
}
