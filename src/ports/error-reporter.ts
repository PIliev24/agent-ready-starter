/** Who the error happened to. An id only: never an email or a name. */
export type ErrorSubject = { userId?: string | null };

export type ErrorReporter = {
  /** Resolves once the report is sent, so a serverless function can end. */
  capture(event: string, cause: unknown, subject?: ErrorSubject): Promise<void>;
};
