import { z } from "zod";
import { logWarn } from "@/lib/log";
import { err, ok } from "@/lib/result";
import type { Llm } from "@/ports/llm";

const ENDPOINT = "https://openrouter.ai/api/v1/chat/completions";
const DEFAULT_TIMEOUT_MS = 30_000;

const reply = z.object({
  model: z.string(),
  choices: z
    .array(z.object({ message: z.object({ content: z.string() }) }))
    .min(1),
});

/** OpenRouter's OpenAI-compatible chat API over plain fetch. Never logs the key or the prompt. */
export function openRouterLlm(
  config: { apiKey: string; model: string; appUrl: string },
  fetchImpl: typeof fetch = fetch,
): Llm {
  return {
    live: true,
    async complete({ prompt, system, timeoutMs = DEFAULT_TIMEOUT_MS }) {
      const started = Date.now();
      try {
        const response = await fetchImpl(ENDPOINT, {
          method: "POST",
          headers: {
            authorization: `Bearer ${config.apiKey}`,
            "content-type": "application/json",
            "http-referer": config.appUrl,
          },
          body: JSON.stringify({
            model: config.model,
            messages: [
              ...(system ? [{ role: "system", content: system }] : []),
              { role: "user", content: prompt },
            ],
          }),
          signal: AbortSignal.timeout(timeoutMs),
        });
        if (!response.ok) {
          logWarn("llm.openrouter_failed", { status: response.status });
          return err("unavailable", "unavailable");
        }
        const parsed = reply.safeParse(await response.json());
        if (!parsed.success) {
          logWarn("llm.openrouter_shape", { model: config.model });
          return err("unexpected", "unexpected");
        }
        return ok({
          text: parsed.data.choices[0]!.message.content,
          model: parsed.data.model,
          latencyMs: Date.now() - started,
        });
      } catch (cause) {
        logWarn("llm.openrouter_failed", {
          error: cause instanceof Error ? cause.name : "unknown",
        });
        return err("unavailable", "unavailable");
      }
    },
  };
}
