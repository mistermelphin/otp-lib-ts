import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createMongoRepository, createMongoSchema } from "./mongo.js";
import type { MongoCollection } from "./mongo.js";

function createMockCollection(): MongoCollection & {
  docs: Map<string, Record<string, unknown>>;
} {
  const docs = new Map<string, Record<string, unknown>>();

  return {
    docs,
    async updateOne(filter: any, update: any, options?: any) {
      const id = filter.otp_id as string;
      const data = update.$set as Record<string, unknown>;
      docs.set(id, { ...data });
    },
    async findOne(filter: any) {
      if (filter.otp !== undefined) {
        for (const doc of docs.values()) {
          if (doc.otp === filter.otp) return doc;
        }
        return null;
      }
      return docs.get(filter.otp_id) ?? null;
    },
    async deleteOne(filter: any) {
      docs.delete(filter.otp_id);
    },
    async deleteMany(filter: any) {
      if (filter.created_at?.$lt) {
        const threshold = filter.created_at.$lt as Date;
        for (const [id, doc] of docs) {
          if (new Date(doc.created_at as string) < threshold) docs.delete(id);
        }
      }
    },
    async createIndexes() {},
  };
}

describe("MongoRepository", () => {
  it("upserts and finds by otp", async () => {
    const coll = createMockCollection();
    const repo = createMongoRepository(coll);

    await repo.upsert({ otpId: "id1", otp: "hash1", createdAt: new Date() });
    const found = await repo.findByOtp("hash1");
    assert.equal(found?.otpId, "id1");
  });

  it("returns null for missing otp", async () => {
    const coll = createMockCollection();
    const repo = createMongoRepository(coll);
    assert.equal(await repo.findByOtp("missing"), null);
  });

  it("deletes by otpId", async () => {
    const coll = createMockCollection();
    const repo = createMongoRepository(coll);
    await repo.upsert({ otpId: "id1", otp: "hash1", createdAt: new Date() });
    await repo.deleteByOtpId("id1");
    assert.equal(await repo.findByOtp("hash1"), null);
  });

  it("overwrites on upsert with same otpId", async () => {
    const coll = createMockCollection();
    const repo = createMongoRepository(coll);
    const now = new Date();
    await repo.upsert({ otpId: "id1", otp: "hash1", createdAt: now });
    await repo.upsert({ otpId: "id1", otp: "hash2", createdAt: now });

    assert.equal(await repo.findByOtp("hash1"), null);
    assert.equal((await repo.findByOtp("hash2"))?.otpId, "id1");
  });
});

describe("createMongoSchema", () => {
  it("executes without error", async () => {
    const coll = createMockCollection();
    await createMongoSchema(coll);
  });
});
