import type { Result } from "@/lib/result";

export type StoredObject = {
  key: string;
  /** Public URL when the bucket serves one, else null. */
  url: string | null;
};

/** Object storage. R2 by default, Vercel Blob as the alternative, memory when unset. */
export type Storage = {
  driver: "r2" | "vercel-blob" | "memory";
  put(
    key: string,
    body: Uint8Array<ArrayBuffer> | string,
    contentType: string,
  ): Promise<Result<StoredObject>>;
  get(
    key: string,
  ): Promise<Result<{ body: Uint8Array; contentType: string } | null>>;
  delete(key: string): Promise<Result<null>>;
};
