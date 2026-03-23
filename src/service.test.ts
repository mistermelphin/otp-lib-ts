import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { OtpService } from "./service.js";
import { DEFAULT_CONFIG } from "./core.js";
import type { OtpRecord, Repository, Sender } from "./types.js";

function createMockRepository(): Repository & { records: Map<string, OtpRecord> } {
  const records = new Map<string, OtpRecord>();
  return {
    records,
    async upsert(record) {
      records.set(record.otpId, record);
    },
    async findByOtp(otpHash) {
      for (const r of records.values()) {
        if (r.otp === otpHash) return r;
      }
      return null;
    },
    async deleteByOtpId(otpId) {
      records.delete(otpId);
    },
    async deleteExpired(threshold) {
      for (const [id, r] of records) {
        if (r.createdAt < threshold) records.delete(id);
      }
    },
  };
}

function createMockSender(fail = false): Sender & { calls: { login: string; code: string }[] } {
  const calls: { login: string; code: string }[] = [];
  return {
    calls,
    async send(login, code) {
      calls.push({ login, code });
      if (fail) throw new Error("send failed");
    },
  };
}

describe("OtpService", () => {
  it("generates, stores, and sends OTP", async () => {
    const repo = createMockRepository();
    const sender = createMockSender();
    const svc = new OtpService(repo, sender, DEFAULT_CONFIG);

    const result = await svc.generate("user@example.com");
    assert.equal(result.code.length, 6);
    assert.equal(result.sendError, null);
    assert.equal(sender.calls.length, 1);
    assert.equal(sender.calls[0].login, "user@example.com");
    assert.equal(repo.records.size, 1);
  });

  it("keeps record when sender fails", async () => {
    const repo = createMockRepository();
    const sender = createMockSender(true);
    const svc = new OtpService(repo, sender, DEFAULT_CONFIG);

    const result = await svc.generate("user@example.com");
    assert.ok(result.sendError);
    assert.equal(repo.records.size, 1);
  });

  it("upserts on repeated generate for same login", async () => {
    const repo = createMockRepository();
    const sender = createMockSender();
    const svc = new OtpService(repo, sender, DEFAULT_CONFIG);

    await svc.generate("user@example.com");
    await svc.generate("user@example.com");
    assert.equal(repo.records.size, 1);
  });

  it("verifies valid OTP and deletes record", async () => {
    const repo = createMockRepository();
    const sender = createMockSender();
    const svc = new OtpService(repo, sender, DEFAULT_CONFIG);

    const { code } = await svc.generate("user@example.com");
    const valid = await svc.verify("user@example.com", code);
    assert.equal(valid, true);
    assert.equal(repo.records.size, 0);
  });

  it("rejects invalid OTP code", async () => {
    const repo = createMockRepository();
    const sender = createMockSender();
    const svc = new OtpService(repo, sender, DEFAULT_CONFIG);

    await svc.generate("user@example.com");
    const valid = await svc.verify("user@example.com", "000000");
    assert.equal(valid, false);
    assert.equal(repo.records.size, 1);
  });

  it("rejects already-used OTP", async () => {
    const repo = createMockRepository();
    const sender = createMockSender();
    const svc = new OtpService(repo, sender, DEFAULT_CONFIG);

    const { code } = await svc.generate("user@example.com");
    await svc.verify("user@example.com", code);
    const valid = await svc.verify("user@example.com", code);
    assert.equal(valid, false);
  });

  it("cleans expired records", async () => {
    const repo = createMockRepository();
    const sender = createMockSender();
    const svc = new OtpService(repo, sender, { ttl: 1, otpLength: 6 });

    await svc.generate("user@example.com");
    await new Promise((r) => setTimeout(r, 10));
    await svc.cleanExpired();
    assert.equal(repo.records.size, 0);
  });

  it("does not clean non-expired records", async () => {
    const repo = createMockRepository();
    const sender = createMockSender();
    const svc = new OtpService(repo, sender, DEFAULT_CONFIG);

    await svc.generate("user@example.com");
    await svc.cleanExpired();
    assert.equal(repo.records.size, 1);
  });

  it("throws on invalid config", () => {
    const repo = createMockRepository();
    const sender = createMockSender();
    assert.throws(() => new OtpService(repo, sender, { ttl: 300_000, otpLength: 2 }));
  });
});
