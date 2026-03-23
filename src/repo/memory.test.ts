import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createMemoryRepository } from "./memory.js";

describe("MemoryRepository", () => {
  it("starts empty", async () => {
    const repo = createMemoryRepository();
    const found = await repo.findByOtp("nonexistent");
    assert.equal(found, null);
  });

  it("upserts and finds by otp", async () => {
    const repo = createMemoryRepository();
    await repo.upsert({ otpId: "id1", otp: "hash1", createdAt: new Date() });

    const found = await repo.findByOtp("hash1");
    assert.equal(found?.otpId, "id1");
  });

  it("overwrites on upsert with same otpId", async () => {
    const repo = createMemoryRepository();
    const now = new Date();
    await repo.upsert({ otpId: "id1", otp: "hash1", createdAt: now });
    await repo.upsert({ otpId: "id1", otp: "hash2", createdAt: now });

    assert.equal(await repo.findByOtp("hash1"), null);
    const found = await repo.findByOtp("hash2");
    assert.equal(found?.otpId, "id1");
  });

  it("returns null for missing otp", async () => {
    const repo = createMemoryRepository();
    assert.equal(await repo.findByOtp("missing"), null);
  });

  it("deletes by otpId", async () => {
    const repo = createMemoryRepository();
    await repo.upsert({ otpId: "id1", otp: "hash1", createdAt: new Date() });
    await repo.deleteByOtpId("id1");
    assert.equal(await repo.findByOtp("hash1"), null);
  });

  it("no error when deleting non-existent otpId", async () => {
    const repo = createMemoryRepository();
    await repo.deleteByOtpId("nonexistent");
  });

  it("deletes expired records", async () => {
    const repo = createMemoryRepository();
    const old = new Date(Date.now() - 10 * 60_000);
    const fresh = new Date();
    await repo.upsert({ otpId: "old", otp: "h1", createdAt: old });
    await repo.upsert({ otpId: "fresh", otp: "h2", createdAt: fresh });

    await repo.deleteExpired(new Date(Date.now() - 5 * 60_000));
    assert.equal(await repo.findByOtp("h1"), null);
    assert.ok(await repo.findByOtp("h2"));
  });
});
