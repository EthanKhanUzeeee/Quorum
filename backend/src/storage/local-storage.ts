import { mkdir, open, stat, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { AppError } from "../lib/errors.js";
import type { Storage } from "./storage.js";

function isMissing(error: unknown): boolean {
  return error instanceof Error && "code" in error && error.code === "ENOENT";
}

export class LocalStorage implements Storage {
  private readonly root: string;

  constructor(directory: string) {
    this.root = resolve(directory);
  }

  private pathFor(key: string): string {
    const segments = key.split("/");
    if (
      key.includes("..") ||
      segments.some((segment) => !/^[\w.-]+$/.test(segment) || segment.endsWith("."))
    ) {
      throw new Error("Invalid storage key");
    }
    return resolve(this.root, ...segments);
  }

  async put(key: string, buffer: Buffer, _mime: string): Promise<void> {
    const path = this.pathFor(key);
    await mkdir(dirname(path), { recursive: true, mode: 0o700 });
    await writeFile(path, buffer, { flag: "wx", mode: 0o600 });
  }

  async get(key: string) {
    try {
      const file = await open(this.pathFor(key), "r");
      return file.createReadStream();
    } catch (error) {
      if (isMissing(error)) throw new AppError(404, "NOT_FOUND", "File not found");
      throw error;
    }
  }

  async exists(key: string): Promise<boolean> {
    try {
      return (await stat(this.pathFor(key))).isFile();
    } catch (error) {
      if (isMissing(error)) return false;
      throw error;
    }
  }
}
