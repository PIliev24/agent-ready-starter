import type { Messages } from "next-intl";

export type AppErrorCode =
  | "validation"
  | "not_found"
  | "conflict"
  | "unauthorized"
  | "rate_limited"
  | "unavailable"
  | "unexpected";

/** A key in the Errors namespace of messages/. The UI translates it. */
export type ErrorKey = keyof Messages["Errors"];

export type AppError = {
  code: AppErrorCode;
  message: ErrorKey;
  fieldErrors?: Partial<Record<string, string[]>>;
};

export type Result<T, E = AppError> =
  { ok: true; data: T } | { ok: false; error: E };

export function ok<T>(data: T): Result<T, never> {
  return { ok: true, data };
}

export function err(
  code: AppErrorCode,
  message: ErrorKey,
  fieldErrors?: Partial<Record<string, string[]>>,
): Result<never> {
  return { ok: false, error: { code, message, fieldErrors } };
}
