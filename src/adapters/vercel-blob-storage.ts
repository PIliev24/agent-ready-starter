import { del, get, put } from "@vercel/blob";
import { logWarn } from "@/lib/log";
import { err, ok } from "@/lib/result";
import type { Storage } from "@/ports/storage";

/** The alternative to R2 when the app stays all-Vercel. Objects are private. */
export function vercelBlobStorage(token: string): Storage {
  function failed(op: string, cause: unknown) {
    logWarn("storage.blob_failed", {
      op,
      error: cause instanceof Error ? cause.name : "unknown",
    });
    return err("unexpected", "unexpected");
  }
  return {
    driver: "vercel-blob",
    async put(key, body, contentType) {
      try {
        await put(key, typeof body === "string" ? body : Buffer.from(body), {
          access: "private",
          contentType,
          token,
          addRandomSuffix: false,
          allowOverwrite: true,
        });
        return ok({ key, url: null });
      } catch (cause) {
        return failed("put", cause);
      }
    },
    async get(key) {
      try {
        const result = await get(key, { access: "private", token });
        if (!result || result.statusCode !== 200) return ok(null);
        const body = new Uint8Array(
          await new Response(result.stream).arrayBuffer(),
        );
        return ok({ body, contentType: result.blob.contentType });
      } catch (cause) {
        return failed("get", cause);
      }
    },
    async delete(key) {
      try {
        await del(key, { token });
        return ok(null);
      } catch (cause) {
        return failed("delete", cause);
      }
    },
  };
}
