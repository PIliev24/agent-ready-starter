import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { createAction, createAuthedAction } from "./action";
import { ok } from "./result";

const schema = z.object({ name: z.string().min(1) });

describe("createAction", () => {
  const action = createAction(() => ({ greeting: "hi" }));

  it("parses FormData and passes deps", async () => {
    const run = action(schema, async (deps, input) =>
      ok(`${deps.greeting} ${input.name}`),
    );
    const form = new FormData();
    form.set("name", "Ada");
    expect(await run(null, form)).toEqual({ ok: true, data: "hi Ada" });
  });

  it("returns field errors instead of calling the handler", async () => {
    const handler = vi.fn();
    const result = await action(schema, handler)(null, { name: "" });
    expect(handler).not.toHaveBeenCalled();
    expect(result).toMatchObject({
      ok: false,
      error: { code: "validation", fieldErrors: { name: expect.any(Array) } },
    });
  });

  it("turns a throw into an unexpected result and reports it", async () => {
    const report = vi.fn(async () => {});
    const failing = createAction(() => ({}), report)(schema, async () => {
      throw new Error("boom");
    });
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await failing(null, { name: "x" })).toMatchObject({
      ok: false,
      error: { code: "unexpected" },
    });
    expect(report).toHaveBeenCalledOnce();
  });
});

describe("createAuthedAction", () => {
  it("refuses a signed-out caller", async () => {
    const authed = createAuthedAction(
      () => ({}),
      async () => null,
    );
    const handler = vi.fn();
    expect(await authed(schema, handler)(null, { name: "x" })).toMatchObject({
      ok: false,
      error: { code: "unauthorized" },
    });
    expect(handler).not.toHaveBeenCalled();
  });

  it("passes the user id to the handler", async () => {
    const authed = createAuthedAction(
      () => ({}),
      async () => "user_1",
    );
    const run = authed(schema, async (_deps, input, userId) =>
      ok(`${userId}:${input.name}`),
    );
    expect(await run(null, { name: "x" })).toEqual({
      ok: true,
      data: "user_1:x",
    });
  });
});
