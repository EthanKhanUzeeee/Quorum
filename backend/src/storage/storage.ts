import type { Readable } from "node:stream";

export interface Storage {
  put(key: string, buffer: Buffer, mime: string): Promise<void>;
  get(key: string): Promise<Readable>;
  exists(key: string): Promise<boolean>;
}
