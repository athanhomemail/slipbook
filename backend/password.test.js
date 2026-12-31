import test from "node:test";
import assert from "node:assert/strict";
import mysql from "mysql2/promise";

test("owner password minimum is six characters outside demo mode", async (t) => {
  const previous = process.env;
  process.env = {
    ...previous,
    NODE_ENV: "production",
    DB_PASSWORD: "test-only",
  };
  t.after(() => {
    process.env = previous;
  });
  const pool = t.mock.method(mysql, "createPool", () => ({
    execute: async () => [{}],
  }));
  process.env.OWNER_PASSWORD = "abc12";
  await assert.rejects(import("./server.js?short"), /at least 6 characters/);
  assert.equal(pool.mock.callCount(), 0);
  process.env.OWNER_PASSWORD = "abc123";
  const { default: app } = await import("./server.js?minimum");
  assert.equal(pool.mock.callCount(), 1);
  assert.equal(typeof app, "function");
});
