/** Stored OTP record with hashed fields. */
export interface OtpRecord {
  /** SHA-256 hash of the login (unique key). */
  otpId: string;
  /** SHA-256 hash of login + OTP code. */
  otp: string;
  /** Creation timestamp. */
  createdAt: Date;
}

/** OTP library configuration. */
export interface OtpConfig {
  /** How long an OTP record is valid (milliseconds). Default: 300_000 (5 min). */
  ttl: number;
  /** Length of the generated numeric OTP code. Default: 6. Minimum: 4. */
  otpLength: number;
}

/** Storage interface for OTP records. */
export interface Repository {
  /** Save a record, overwriting any existing one with the same otpId. */
  upsert(record: OtpRecord): Promise<void>;
  /** Find a record by its otp hash. Throws/returns null if not found. */
  findByOtp(otpHash: string): Promise<OtpRecord | null>;
  /** Delete a record by otpId. No-op if it doesn't exist. */
  deleteByOtpId(otpId: string): Promise<void>;
  /** Delete all records with createdAt before the threshold. */
  deleteExpired(threshold: Date): Promise<void>;
}

/** Delivery interface for sending OTP codes. */
export interface Sender {
  /** Send the OTP code to the given login (email, phone, etc.). */
  send(login: string, code: string): Promise<void>;
}
