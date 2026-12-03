import { ok } from "@/lib/result";
import type { Storage } from "@/ports/storage";

/** No storage keys: objects live in this process until it exits. */
export function memoryStorage(): Storage {
  const objects = new Map<
    string,
    { body: Uint8Array<ArrayBuffer>; contentType: string }
  >();
  return {
    driver: "memory",
    async put(key, body, contentType) {
      const bytes =
        typeof body === "string" ? new TextEncoder().encode(body) : body;
      objects.set(key, { body: bytes, contentType });
      return ok({ key, url: null });
    },
    async get(key) {
      return ok(objects.get(key) ?? null);
    },
    async delete(key) {
      objects.delete(key);
      return ok(null);
    },
  };
}
