import { S3Client } from "@aws-sdk/client-s3";
import type { Config } from "../config.js";
import { LocalStorage } from "./local-storage.js";
import { R2Storage } from "./r2-storage.js";
import type { Storage } from "./storage.js";

type StorageConfig = Pick<
  Config,
  | "STORAGE_DRIVER"
  | "UPLOAD_DIR"
  | "R2_ACCOUNT_ID"
  | "R2_ACCESS_KEY_ID"
  | "R2_SECRET_ACCESS_KEY"
  | "R2_BUCKET"
>;

export function createStorage(config: StorageConfig): Storage {
  if (config.STORAGE_DRIVER === "local") return new LocalStorage(config.UPLOAD_DIR);

  const { R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET } = config;
  if (!R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY) {
    throw new Error("R2 account ID and credentials are required for R2 storage");
  }
  const client = new S3Client({
    endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    region: "auto",
    credentials: { accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY },
    requestChecksumCalculation: "WHEN_REQUIRED",
  });
  return new R2Storage(client, R2_BUCKET);
}
