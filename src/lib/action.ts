import { z } from "zod";
import { logError } from "./log";
import { err, type Result } from "./result";

export type ActionState<T> = Result<T> | null;

/**
 * Keys ending in `[]` always become arrays, so a single checked box still
 * parses as a one-element list.
 */
function formDataToObject(form: FormData): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of new Set(form.keys())) {
    if (key.startsWith("$ACTION")) continue;
    out[key.endsWith("[]") ? key.slice(0, -2) : key] = key.endsWith("[]")
      ? form.getAll(key)
      : form.get(key);
  }
  return out;
}

/** Sends a caught error on to error tracking. Must not throw. */
export type ReportError = (event: string, cause: unknown) => Promise<void>;

type Handler<D, I, T> = (deps: D, input: I) => Promise<Result<T>>;

/**
 * Binds a deps factory once. `action(schema, fn)` then parses FormData or a
 * plain object, runs `fn`, and turns a throw into an "unexpected" Result.
 * The returned function fits `useActionState`.
 */
export function createAction<D>(getDeps: () => D, report?: ReportError) {
  return function action<S extends z.ZodType, T>(
    schema: S,
    fn: Handler<D, z.output<S>, T>,
  ) {
    return async (
      _prev: ActionState<T>,
      input: FormData | z.input<S>,
    ): Promise<Result<T>> => {
      const parsed = schema.safeParse(
        input instanceof FormData ? formDataToObject(input) : input,
      );
      if (!parsed.success) {
        const { fieldErrors } = z.flattenError(parsed.error);
        return err("validation", "validation", fieldErrors);
      }
      try {
        return await fn(getDeps(), parsed.data);
      } catch (cause) {
        // Next signals redirect() and notFound() by throwing. Let them through.
        if (isNextControlFlow(cause)) throw cause;
        logError("action.unexpected", cause);
        await report?.("action.unexpected", cause);
        return err("unexpected", "unexpected");
      }
    };
  };
}

/**
 * `action` that runs only for a signed-in user and hands the handler the
 * user id. Signed-out callers get an "unauthorized" Result.
 */
export function createAuthedAction<D>(
  getDeps: () => D,
  userId: () => Promise<string | null>,
  report?: ReportError,
) {
  const action = createAction(getDeps, report);
  return function authedAction<S extends z.ZodType, T>(
    schema: S,
    fn: (deps: D, input: z.output<S>, userId: string) => Promise<Result<T>>,
  ) {
    return action(schema, async (deps, input) => {
      const id = await userId();
      if (!id) return err("unauthorized", "signInRequired");
      return fn(deps, input, id);
    });
  };
}

function isNextControlFlow(cause: unknown): boolean {
  const digest =
    cause && typeof cause === "object" && "digest" in cause
      ? String(cause.digest)
      : "";
  return digest.startsWith("NEXT_REDIRECT") || digest.startsWith("NEXT_HTTP_");
}
