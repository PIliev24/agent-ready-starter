import { describe, expect, it, vi } from "vitest";
import { r2Storage } from "./r2-storage";

const config = {
  accountId: "acc",
  accessKeyId: "id",
  secretAccessKey: "secret",
  bucket: "uploads",
  publicUrl: "https://files.example.com/",
};

describe("r2Storage", () => {
  it("signs a PUT to the bucket's S3 endpoint and returns the public URL", async () => {
    const requests: Request[] = [];
    const fetchImpl = (async (request: Request) => {
      requests.push(request);
      return new Response(null, { status: 200 });
    }) as unknown as typeof fetch;
    const storage = r2Storage(config, fetchImpl);

    const result = await storage.put("avatars/a b.png", "x", "image/png");

    expect(result).toEqual({
      ok: true,
      data: {
        key: "avatars/a b.png",
        url: "https://files.example.com/avatars/a b.png",
      },
    });
    expect(requests[0]!.method).toBe("PUT");
    expect(requests[0]!.url).toBe(
      "https://acc.r2.cloudflarestorage.com/uploads/avatars/a%20b.png",
    );
    expect(requests[0]!.headers.get("authorization")).toMatch(/^AWS4-HMAC/);
  });

  it("reads a missing object as null and logs other failures without the key", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const statuses = [404, 500];
    const fetchImpl = (async () =>
      new Response(null, {
        status: statuses.shift(),
      })) as unknown as typeof fetch;
    const storage = r2Storage(config, fetchImpl);

    expect(await storage.get("missing")).toEqual({ ok: true, data: null });
    expect((await storage.get("broken")).ok).toBe(false);
    expect(String(warn.mock.calls[0]?.[0])).not.toContain("secret");
  });
});
