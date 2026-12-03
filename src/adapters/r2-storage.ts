import { AwsClient } from "aws4fetch";
import { logWarn } from "@/lib/log";
import { err, ok } from "@/lib/result";
import type { Storage } from "@/ports/storage";

export type R2Config = {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
  /** The bucket's public domain (r2.dev or custom). Unset keeps objects private. */
  publicUrl?: string;
};

/** Cloudflare R2 through its S3 API, signed with aws4fetch (no AWS SDK). */
export function r2Storage(
  config: R2Config,
  fetchImpl: typeof fetch = fetch,
): Storage {
  const client = new AwsClient({
    accessKeyId: config.accessKeyId,
    secretAccessKey: config.secretAccessKey,
    service: "s3",
    region: "auto",
  });
  const base = `https://${config.accountId}.r2.cloudflarestorage.com/${config.bucket}`;
  const objectUrl = (key: string) =>
    `${base}/${key.split("/").map(encodeURIComponent).join("/")}`;

  async function send(key: string, init: RequestInit): Promise<Response> {
    const request = await client.sign(objectUrl(key), init);
    return fetchImpl(request);
  }

  function failed(op: string, status: number) {
    logWarn("storage.r2_failed", { op, status });
    return err("unexpected", "unexpected");
  }

  return {
    driver: "r2",
    async put(key, body, contentType) {
      const response = await send(key, {
        method: "PUT",
        body,
        headers: { "content-type": contentType },
      });
      if (!response.ok) return failed("put", response.status);
      const url = config.publicUrl
        ? `${config.publicUrl.replace(/\/+$/, "")}/${key}`
        : null;
      return ok({ key, url });
    },
    async get(key) {
      const response = await send(key, { method: "GET" });
      if (response.status === 404) return ok(null);
      if (!response.ok) return failed("get", response.status);
      return ok({
        body: new Uint8Array(await response.arrayBuffer()),
        contentType:
          response.headers.get("content-type") ?? "application/octet-stream",
      });
    },
    async delete(key) {
      const response = await send(key, { method: "DELETE" });
      if (!response.ok && response.status !== 404) {
        return failed("delete", response.status);
      }
      return ok(null);
    },
  };
}
