import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { generateOtp, buildRecord, sha256Hex, validateConfig, DEFAULT_CONFIG, MIN_OTP_LENGTH } from "./core.js";

describe("generateOtp", () => {
  it("generates a 6-digit code by default", () => {
    const code = generateOtp(6);
    assert.equal(code.length, 6);
    assert.match(code, /^\d+$/);
  });

  it("generates a code of custom length", () => {
    const code = generateOtp(8);
    assert.equal(code.length, 8);
    assert.match(code, /^\d+$/);
  });

  it("rejects length below minimum", () => {
    assert.throws(() => generateOtp(3), /at least 4/);
  });

  it("produces only digits across many iterations", () => {
    for (let i = 0; i < 100; i++) {
      const code = generateOtp(6);
      assert.match(code, /^\d{6}$/);
    }
  });
});

describe("buildRecord", () => {
  it("hashes login and login+code with SHA-256", () => {
    const record = buildRecord("user@example.com", "123456");
    assert.equal(record.otpId, sha256Hex("user@example.com"));
    assert.equal(record.otp, sha256Hex("user@example.com123456"));
    assert.ok(record.createdAt instanceof Date);
  });

  it("produces same otpId for same login", () => {
    const r1 = buildRecord("user@example.com", "111111");
    const r2 = buildRecord("user@example.com", "222222");
    assert.equal(r1.otpId, r2.otpId);
    assert.notEqual(r1.otp, r2.otp);
  });
});

describe("validateConfig", () => {
  it("accepts default config", () => {
    assert.doesNotThrow(() => validateConfig(DEFAULT_CONFIG));
  });

  it("rejects otpLength below minimum", () => {
    assert.throws(() => validateConfig({ ...DEFAULT_CONFIG, otpLength: 3 }), /at least/);
  });

  it("rejects non-positive ttl", () => {
    assert.throws(() => validateConfig({ ...DEFAULT_CONFIG, ttl: 0 }), /positive/);
  });
});
