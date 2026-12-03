import { describe, expect, it, vi } from "vitest";
import { openRouterLlm } from "./openrouter-llm";

const config = {
  apiKey: "sk-or-secret",
  model: "test/model",
  appUrl: "http://localhost:3000",
};

describe("openRouterLlm", () => {
  it("sends the prompt and returns the first choice", async () => {
    let body: unknown;
    const fetchImpl = (async (_url: string, init: RequestInit) => {
      body = JSON.parse(String(init.body));
      return Response.json({
        model: "test/model",
        choices: [{ message: { content: "hello" } }],
      });
    }) as unknown as typeof fetch;

    const result = await openRouterLlm(config, fetchImpl).complete({
      prompt: "hi",
      system: "be brief",
    });

    expect(result).toMatchObject({
      ok: true,
      data: { text: "hello", model: "test/model" },
    });
    expect(body).toEqual({
      model: "test/model",
      messages: [
        { role: "system", content: "be brief" },
        { role: "user", content: "hi" },
      ],
    });
  });

  it("returns unavailable on an HTTP error and never logs the key", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const fetchImpl = (async () =>
      new Response("nope", { status: 401 })) as unknown as typeof fetch;

    const result = await openRouterLlm(config, fetchImpl).complete({
      prompt: "hi",
    });

    expect(result).toMatchObject({ ok: false, error: { code: "unavailable" } });
    expect(JSON.stringify(warn.mock.calls)).not.toContain("sk-or-secret");
  });
});
