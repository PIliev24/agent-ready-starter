export type HealthReport = {
  ok: boolean;
  database: "ok" | "down";
  environment: string;
  commit: string | null;
  /** Which adapter backs each port: "stripe" or "disabled", "resend" or "log". */
  adapters: Record<string, string>;
};
