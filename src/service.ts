import { buildRecord, generateOtp, sha256Hex, validateConfig } from "./core.js";
import type { OtpConfig, Repository, Sender } from "./types.js";

/** Result of a generate operation. */
export interface GenerateResult {
  /** The generated OTP code (plaintext). */
  code: string;
  /** Non-null if the sender failed; record is still stored. */
  sendError: Error | null;
}

/** High-level OTP service handling the full lifecycle. */
export class OtpService {
  private readonly repo: Repository;
  private readonly sender: Sender;
  private readonly config: OtpConfig;

  constructor(repo: Repository, sender: Sender, config: OtpConfig) {
    validateConfig(config);
    this.repo = repo;
    this.sender = sender;
    this.config = config;
  }

  /**
   * Generate a new OTP for the given login: create code, store hashed record,
   * and send via sender. Record is kept even if sending fails.
   */
  async generate(login: string): Promise<GenerateResult> {
    const code = generateOtp(this.config.otpLength);
    const record = buildRecord(login, code);
    await this.repo.upsert(record);

    let sendError: Error | null = null;
    try {
      await this.sender.send(login, code);
    } catch (err) {
      sendError = err instanceof Error ? err : new Error(String(err));
    }

    return { code, sendError };
  }

  /**
   * Verify an OTP code for the given login. Deletes the record on success.
   * Returns true if valid, false if not found.
   */
  async verify(login: string, code: string): Promise<boolean> {
    const otpHash = sha256Hex(login + code);
    const record = await this.repo.findByOtp(otpHash);
    if (!record) {
      return false;
    }
    await this.repo.deleteByOtpId(record.otpId);
    return true;
  }

  /** Remove all OTP records older than the configured TTL. */
  async cleanExpired(): Promise<void> {
    const threshold = new Date(Date.now() - this.config.ttl);
    await this.repo.deleteExpired(threshold);
  }
}
