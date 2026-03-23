import type { OtpRecord, Repository } from "../types.js";

/** Creates an in-memory Repository. Data does not persist across process restarts. */
export function createMemoryRepository(): Repository {
  const records = new Map<string, OtpRecord>();

  return {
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
