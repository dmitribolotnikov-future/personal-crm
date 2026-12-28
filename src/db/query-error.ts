import { DrizzleQueryError } from "drizzle-orm";
import { DatabaseError } from "pg";

export function sanitizeQueryError(error: unknown): unknown {
  // Separate server bundles can load different copies of Drizzle.
  const isQueryError =
    error instanceof DrizzleQueryError ||
    (typeof error === "object" &&
      error !== null &&
      "query" in error &&
      typeof error.query === "string" &&
      "params" in error &&
      Array.isArray(error.params));
  if (!isQueryError && !(error instanceof DatabaseError)) {
    return error;
  }
  const cause = isQueryError && "cause" in error ? error.cause : error;

  // PostgreSQL messages and details can also include parameter values.
  const code =
    cause && typeof cause === "object" && "code" in cause ? cause.code : null;
  const suffix =
    typeof code === "string" && /^[A-Z0-9_]{1,32}$/.test(code)
      ? ` (${code})`
      : "";
  return new Error(`Database query failed${suffix}`);
}

export async function runQuery<T>(query: PromiseLike<T>): Promise<T> {
  try {
    return await query;
  } catch (error) {
    throw sanitizeQueryError(error);
  }
}
