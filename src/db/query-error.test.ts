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

test("redacts query errors from a separate Drizzle bundle", async () => {
  const params = [
    "PrivateName",
    "79991234567",
    "private@example.org",
    "PrivateNote",
  ];
  const query = "insert into contacts values ($1, $2, $3, $4)";
  const original = Object.assign(
    new Error(`Failed query: ${query}\nparams: ${params}`),
    {
      query,
      params,
      cause: Object.assign(new Error(params.join(", ")), { code: "23514" }),
    },
  );
  const error = await runQuery(Promise.reject(original)).catch(
    (error: unknown) => error,
  );
  expect(inspect(error)).toContain("Database query failed (23514)");
  for (const value of [query, ...params])
    expect(inspect(error)).not.toContain(value);
});

test("preserves unrelated errors", async () => {
  const error = new Error("Unrelated failure");
  await expect(runQuery(Promise.reject(error))).rejects.toBe(error);
});
