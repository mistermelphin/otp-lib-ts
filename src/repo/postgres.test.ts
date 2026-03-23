import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createPostgresRepository, createPostgresSchema } from "./postgres.js";
import type { PgClient } from "./postgres.js";

function createMockPgClient(): PgClient & { records: Map<string, Record<string, unknown>> } {
  const records = new Map<string, Record<string, unknown>>();

  return {
    records,
    async query(text: string, values?: unknown[]) {
      if (text.includes("INSERT")) {
        const [otpId, otp, createdAt] = values as [string, string, Date];
        records.set(otpId, { otp_id: otpId, otp, created_at: createdAt });
        return { rows: [] };
      }
      if (text.includes("SELECT")) {
        const otpHash = values![0] as string;
        for (const row of records.values()) {
          if (row.otp === otpHash) return { rows: [row] };
        }
        return { rows: [] };
      }
      if (text.includes("DELETE") && text.includes("otp_id")) {
        records.delete(values![0] as string);
        return { rows: [] };
      }
      if (text.includes("DELETE") && text.includes("created_at")) {
        const threshold = values![0] as Date;
        for (const [id, row] of records) {
          if (new Date(row.created_at as string) < threshold) records.delete(id);
        }
        return { rows: [] };
      }
      return { rows: [] };
    },
  };
}

describe("PostgresRepository", () => {
  it("upserts and finds by otp", async () => {
    const client = createMockPgClient();
    const repo = createPostgresRepository(client);

    await repo.upsert({ otpId: "id1", otp: "hash1", createdAt: new Date() });
    const found = await repo.findByOtp("hash1");
    assert.equal(found?.otpId, "id1");
  });

  it("returns null for missing otp", async () => {
    const client = createMockPgClient();
    const repo = createPostgresRepository(client);
    assert.equal(await repo.findByOtp("missing"), null);
  });

  it("deletes by otpId", async () => {
    const client = createMockPgClient();
    const repo = createPostgresRepository(client);
    await repo.upsert({ otpId: "id1", otp: "hash1", createdAt: new Date() });
    await repo.deleteByOtpId("id1");
    assert.equal(await repo.findByOtp("hash1"), null);
  });

  it("uses custom table name", () => {
    const client = createMockPgClient();
    const repo = createPostgresRepository(client, { tableName: "custom" });
    assert.ok(repo);
  });
});

describe("createPostgresSchema", () => {
  it("executes without error", async () => {
    const client = createMockPgClient();
    await createPostgresSchema(client);
  });
});
