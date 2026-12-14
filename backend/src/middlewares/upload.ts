import { posix } from "node:path";
import type { RequestHandler } from "express";
import multer from "multer";
import { AppError } from "../lib/errors.js";

const maxFileSize = 10 * 1024 * 1024;
const parseUpload = multer({
  storage: multer.memoryStorage(),
  // Browsers send UTF-8 filenames; multer would otherwise read them as latin1.
  defParamCharset: "utf8",
  // Busboy reports the limit when it is reached. Allow exactly 10 MB.
  limits: { fileSize: maxFileSize + 1, files: 1, fields: 0 },
}).single("file");

function fileTooLarge() {
  return new AppError(413, "FILE_TOO_LARGE", "File exceeds the 10 MB limit");
}

export const uploadFile: RequestHandler = (req, res, next) => {
  parseUpload(req, res, (error?: unknown) => {
    if (error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE") {
      return next(fileTooLarge());
    }
    if (error) return next(new AppError(400, "VALIDATION", "Expected one multipart file"));
    next();
  });
};

const allowedTypes = new Map([
  [".pdf", { mime: "application/pdf", signature: Buffer.from("%PDF") }],
  [".png", { mime: "image/png", signature: Buffer.from("89504e470d0a1a0a", "hex") }],
  [".jpg", { mime: "image/jpeg", signature: Buffer.from("ffd8ff", "hex") }],
  [".jpeg", { mime: "image/jpeg", signature: Buffer.from("ffd8ff", "hex") }],
  [".xlsx", {
    mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    signature: Buffer.from("504b0304", "hex"),
  }],
  [".csv", { mime: "text/csv", signature: null }],
]);

export function validateUpload(file: Express.Multer.File | undefined) {
  if (!file) throw new AppError(400, "VALIDATION", "A file is required");
  const { buffer } = file;
  if (buffer.length > maxFileSize) throw fileTooLarge();

  const name = posix.basename(file.originalname.replaceAll("\\", "/"))
    .replace(/[\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}]/gu, "")
    .trim();
  const originalExtension = posix.extname(name);
  const extension = originalExtension.toLowerCase();
  const type = allowedTypes.get(extension);
  if (
    !type ||
    buffer.length === 0 ||
    (type.signature ? !buffer.subarray(0, type.signature.length).equals(type.signature) : buffer.includes(0))
  ) {
    throw new AppError(415, "UNSUPPORTED_TYPE", "Upload a PDF, PNG, JPEG, XLSX, or CSV file");
  }

  const stem = Array.from(name.slice(0, -originalExtension.length)).slice(0, 180).join("");
  return { buffer, originalName: stem + originalExtension, extension, mime: type.mime };
}
