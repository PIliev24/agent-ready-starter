import { ok } from "@/lib/result";
import type { Llm } from "@/ports/llm";

/** No OpenRouter key: a deterministic reply so local flows still run. */
export const fakeLlm: Llm = {
  live: false,
  async complete({ prompt }) {
    return ok({
      text: `[fake reply] ${prompt.slice(0, 80)}`,
      model: "fake",
      latencyMs: 0,
    });
  },
};
