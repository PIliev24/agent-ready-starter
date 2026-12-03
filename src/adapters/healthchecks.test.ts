import { afterEach, describe, expect, it, vi } from "vitest";
import { healthchecksCronMonitor } from "./healthchecks";

const KEY = "ping-key-secret";

afterEach(() => vi.restoreAllMocks());

type Call = { path: string; rid: string | null; body: string };

function recorder(respond: (path: string) => Promise<Response> | Response) {
  const calls: Call[] = [];
  const fetchImpl = (async (
    input: string | URL | Request,
    init?: RequestInit,
  ) => {
    const url = new URL(String(input));
    const path = url.pathname.replace(`/${KEY}`, "");
    calls.push({
      path,
      rid: url.searchParams.get("rid"),
      body: String(init?.body ?? ""),
    });
    return respond(path);
  }) as typeof fetch;
  return { calls, fetchImpl };
}

function warnings(): unknown[] {
  const logged: unknown[] = [];
  vi.spyOn(console, "warn").mockImplementation((line: string) => {
    logged.push(JSON.parse(line));
  });
  return logged;
}

const ok = () => new Response("OK");

describe("healthchecksCronMonitor", () => {
  it("pings start then success with one run id and returns the job result", async () => {
    const { calls, fetchImpl } = recorder(ok);
    const monitor = healthchecksCronMonitor(
      { pingKey: KEY, slugSuffix: "" },
      fetchImpl,
    );

    const result = await monitor("cleanup", async () => ({
      status: 200,
      body: { ok: true },
    }));

    expect(result).toEqual({ status: 200, body: { ok: true } });
    expect(calls.map((c) => [c.path, c.body])).toEqual([
      ["/cleanup/start", ""],
      ["/cleanup", "status 200"],
    ]);
    expect(calls[0]!.rid).toMatch(/^[0-9a-f-]{36}$/);
    expect(calls[1]!.rid).toBe(calls[0]!.rid);
  });

  it("pings fail for a 5xx result and for a throw, which it rethrows", async () => {
    const { calls, fetchImpl } = recorder(ok);
    const monitor = healthchecksCronMonitor(
      { pingKey: KEY, slugSuffix: "-preview" },
      fetchImpl,
    );

    await monitor("cleanup", async () => ({ status: 500 }));
    const smtp = new TypeError("smtp down for maria@example.com");
    await expect(
      monitor("cleanup", async () => {
        throw smtp;
      }),
    ).rejects.toBe(smtp);

    expect(calls.map((c) => [c.path, c.body])).toEqual([
      ["/cleanup-preview/start", ""],
      ["/cleanup-preview/fail", "status 500"],
      ["/cleanup-preview/start", ""],
      ["/cleanup-preview/fail", "threw TypeError"],
    ]);
  });

  it("sends success only after the start ping settles", async () => {
    let releaseStart!: () => void;
    const order: string[] = [];
    const { fetchImpl } = recorder(async (path) => {
      if (path.endsWith("/start")) {
        await new Promise<void>((resolve) => (releaseStart = resolve));
      }
      order.push(path);
      return ok();
    });
    const monitor = healthchecksCronMonitor(
      { pingKey: KEY, slugSuffix: "" },
      fetchImpl,
    );

    const done = monitor("cleanup", async () => {
      order.push("job");
      return { status: 200 };
    });
    await vi.waitFor(() => expect(order).toEqual(["job"]));
    releaseStart();
    await done;

    expect(order).toEqual(["job", "/cleanup/start", "/cleanup"]);
  });

  it("times out a hanging ping, logs it without the key, and still returns", async () => {
    const logged = warnings();
    const fetchImpl = ((_url: string, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () =>
          reject(init.signal?.reason),
        );
      })) as unknown as typeof fetch;
    const monitor = healthchecksCronMonitor(
      { pingKey: KEY, slugSuffix: "", timeoutMs: 20 },
      fetchImpl,
    );

    const result = await monitor("cleanup", async () => ({ status: 200 }));

    expect(result).toEqual({ status: 200 });
    expect(logged).toEqual([
      {
        event: "cron.healthchecks_ping_failed",
        slug: "cleanup",
        signal: "start",
        reason: "TimeoutError",
      },
      {
        event: "cron.healthchecks_ping_failed",
        slug: "cleanup",
        signal: "success",
        reason: "TimeoutError",
      },
    ]);
    expect(JSON.stringify(logged)).not.toContain(KEY);
  });

  it("retries a network error or 5xx once and does not retry a 4xx", async () => {
    const logged = warnings();
    let starts = 0;
    const { calls, fetchImpl } = recorder((path) => {
      if (path.endsWith("/start")) {
        starts += 1;
        if (starts === 1) throw new TypeError("fetch failed");
        return new Response("", { status: 503 });
      }
      return new Response("not found", { status: 404 });
    });
    const monitor = healthchecksCronMonitor(
      { pingKey: KEY, slugSuffix: "" },
      fetchImpl,
    );

    await monitor("cleanup", async () => ({ status: 200 }));

    expect(calls.map((c) => c.path)).toEqual([
      "/cleanup/start",
      "/cleanup/start",
      "/cleanup",
    ]);
    expect(logged).toEqual([
      {
        event: "cron.healthchecks_ping_failed",
        slug: "cleanup",
        signal: "start",
        reason: "http_503",
      },
      {
        event: "cron.healthchecks_ping_failed",
        slug: "cleanup",
        signal: "success",
        reason: "http_404",
      },
    ]);
  });
});
