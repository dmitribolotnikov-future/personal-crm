import { inspect } from "node:util";
import { DrizzleQueryError } from "drizzle-orm";
import { DatabaseError } from "pg";
import { expect, test } from "vitest";
import { runQuery } from "./query-error";

test("keeps database diagnostics without exposing query values", async () => {
  const cause = new DatabaseError('invalid input "private-note"', 0, "error");
  cause.code = "22P02";
  cause.detail = "private-note";
  const original = new DrizzleQueryError("select $1", ["private-note"], cause);

  const error = await runQuery(Promise.reject(original)).catch(
    (error: unknown) => error,
  );
  expect(inspect(error)).toContain("22P02");
  expect(inspect(error)).not.toMatch(/private-note|select \$1/);
});

test("preserves unrelated errors", async () => {
  const error = new Error("Unrelated failure");
  await expect(runQuery(Promise.reject(error))).rejects.toBe(error);
});
