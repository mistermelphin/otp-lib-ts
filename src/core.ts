import { createHash, randomInt } from "node:crypto";
import type { OtpConfig, OtpRecord } from "./types.js";

/** Minimum allowed OTP code length. */
export const MIN_OTP_LENGTH = 4;

/** Default configuration values. */
export const DEFAULT_CONFIG: OtpConfig = {
  ttl: 5 * 60 * 1000, // 5 minutes
  otpLength: 6,
};

/** Validate an OTP configuration. Throws on invalid values. */
export function validateConfig(config: OtpConfig): void {
  if (config.otpLength < MIN_OTP_LENGTH) {
    throw new Error(
      `otp: otpLength must be at least ${MIN_OTP_LENGTH}, got ${config.otpLength}`
    );
  }
  if (config.ttl <= 0) {
    throw new Error(`otp: ttl must be positive, got ${config.ttl}`);
  }
}

/**
 * Generate a cryptographically random numeric OTP code.
 * @param length - Number of digits. Must be >= MIN_OTP_LENGTH.
 */
export function generateOtp(length: number): string {
  if (length < MIN_OTP_LENGTH) {
    throw new Error(
      `otp: length must be at least ${MIN_OTP_LENGTH}, got ${length}`
    );
  }
  let code = "";
  for (let i = 0; i < length; i++) {
    code += randomInt(0, 10).toString();
  }
  return code;
}

/**
 * Build an OTP record by hashing the login and login+code with SHA-256.
 */
export function buildRecord(login: string, code: string): OtpRecord {
  return {
    otpId: sha256Hex(login),
    otp: sha256Hex(login + code),
    createdAt: new Date(),
  };
}

/** Compute SHA-256 hex digest of a string. */
export function sha256Hex(input: string): string {
  return createHash("sha256").update(input).digest("hex");
}
