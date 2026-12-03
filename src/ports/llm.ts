import type { Result } from "@/lib/result";

export type LlmReply = { text: string; model: string; latencyMs: number };

export type Llm = {
  /** False on the fake adapter, so callers can label fake output. */
  live: boolean;
  complete(input: {
    prompt: string;
    system?: string;
    timeoutMs?: number;
  }): Promise<Result<LlmReply>>;
};
