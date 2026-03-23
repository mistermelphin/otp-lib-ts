import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createSqliteRepository, createSqliteSchema } from "./sqlite.js";
import type { SqliteDatabase, SqliteStatement } from "./sqlite.js";

function createMockSqliteDB(): SqliteDatabase & {
  records: Map<string, Record<string, unknown>>;
} {
  const records = new Map<string, Record<string, unknown>>();

  return {
    records,
    prepare(sql: string): SqliteStatement {
      return {
        run(...params: unknown[]) {
          if (sql.includes("INSERT")) {
            const [otpId, otp, createdAt] = params as [string, string, string];
            records.set(otpId, { otp_id: otpId, otp, created_at: createdAt });
          } else if (sql.includes("DELETE") && sql.includes("otp_id")) {
            records.delete(params[0] as string);
          } else if (sql.includes("DELETE") && sql.includes("created_at")) {
            const threshold = params[0] as string;
            for (const [id, row] of records) {
              if ((row.created_at as string) < threshold) records.delete(id);
            }
          }
        },
        get(...params: unknown[]): Record<string, unknown> | undefined {
          const otpHash = params[0] as string;
          for (const row of records.values()) {
            if (row.otp === otpHash) return row;
          }
          return undefined;
        },
        all(): Record<string, unknown>[] {
          return Array.from(records.values());
        },
      };
    },
    exec() {},
  };
}

describe("SqliteRepository", () => {
  it("upserts and finds by otp", async () => {
    const db = createMockSqliteDB();
    const repo = createSqliteRepository(db);

    await repo.upsert({ otpId: "id1", otp: "hash1", createdAt: new Date() });
    const found = await repo.findByOtp("hash1");
    assert.equal(found?.otpId, "id1");
  });

  it("returns null for missing otp", async () => {
    const db = createMockSqliteDB();
    const repo = createSqliteRepository(db);
    assert.equal(await repo.findByOtp("missing"), null);
  });

  it("deletes by otpId", async () => {
    const db = createMockSqliteDB();
    const repo = createSqliteRepository(db);
    await repo.upsert({ otpId: "id1", otp: "hash1", createdAt: new Date() });
    await repo.deleteByOtpId("id1");
    assert.equal(await repo.findByOtp("hash1"), null);
  });

  it("overwrites on upsert with same otpId", async () => {
    const db = createMockSqliteDB();
    const repo = createSqliteRepository(db);
    const now = new Date();
    await repo.upsert({ otpId: "id1", otp: "hash1", createdAt: now });
    await repo.upsert({ otpId: "id1", otp: "hash2", createdAt: now });

    assert.equal(await repo.findByOtp("hash1"), null);
    assert.equal((await repo.findByOtp("hash2"))?.otpId, "id1");
  });
});

describe("createSqliteSchema", () => {
  it("executes without error", () => {
    const db = createMockSqliteDB();
    createSqliteSchema(db);
  });
});
