import { pipeline } from "node:stream/promises";
import type { Request, Response } from "express";
import { z } from "zod";
import type { FilesService } from "../services/files-service.js";

const fileId = z.object({ id: z.guid() });

function inlineFilename(name: string): string {
  const fallback = name.replace(/[^ -~]|["\\%]/g, "_");
  const disposition = `inline; filename="${fallback}"`;
  if (fallback === name) return disposition;

  const encoded = encodeURIComponent(name).replace(/[!'()*]/g, (character) =>
    `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
  );
  return `${disposition}; filename*=UTF-8''${encoded}`;
}

export async function postFile(files: FilesService, req: Request, res: Response) {
  res.status(201).json(await files.saveUpload(req.user!, req.file));
}

export async function getFile(files: FilesService, req: Request, res: Response) {
  const { id } = fileId.parse(req.params);
  const { originalName, mime, sizeBytes, stream } = await files.openDownload(req.user!, id);
  res.setHeader("Content-Type", mime);
  res.set({
    "Cache-Control": "private, no-store",
    "Content-Disposition": inlineFilename(originalName),
    "Content-Length": String(sizeBytes),
    "X-Content-Type-Options": "nosniff",
  });
  await pipeline(stream, res);
}
