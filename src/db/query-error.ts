import { DrizzleQueryError } from "drizzle-orm";
import { DatabaseError } from "pg";

export function sanitizeQueryError(error: unknown): unknown {
  const cause = error instanceof DrizzleQueryError ? error.cause : error;
  if (!(error instanceof DrizzleQueryError || cause instanceof DatabaseError)) {
    return error;
  }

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
