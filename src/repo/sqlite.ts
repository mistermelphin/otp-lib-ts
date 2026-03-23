import type { OtpRecord, Repository } from "../types.js";

/** Minimal interface for a better-sqlite3 Database. */
export interface SqliteDatabase {
  prepare(sql: string): SqliteStatement;
  exec(sql: string): void;
}

export interface SqliteStatement {
  run(...params: unknown[]): void;
  get(...params: unknown[]): Record<string, unknown> | undefined;
  all(...params: unknown[]): Record<string, unknown>[];
}

export interface SqliteOptions {
  tableName?: string;
}

/** Creates a SQLite-backed Repository. better-sqlite3 is synchronous, but the returned repository wraps calls in async. */
export function createSqliteRepository(
  db: SqliteDatabase,
  opts: SqliteOptions = {},
): Repository {
  const table = opts.tableName ?? "otp";

  return {
    async upsert(record) {
      db.prepare(
        `INSERT OR REPLACE INTO ${table} (otp_id, otp, created_at) VALUES (?, ?, ?)`,
      ).run(record.otpId, record.otp, record.createdAt.toISOString());
    },

    async findByOtp(otpHash) {
      const row = db.prepare(
        `SELECT otp_id, otp, created_at FROM ${table} WHERE otp = ?`,
      ).get(otpHash);
      if (!row) return null;
      return {
        otpId: row.otp_id as string,
        otp: row.otp as string,
        createdAt: new Date(row.created_at as string),
      };
    },

    async deleteByOtpId(otpId) {
      db.prepare(`DELETE FROM ${table} WHERE otp_id = ?`).run(otpId);
    },

    async deleteExpired(threshold) {
      db.prepare(`DELETE FROM ${table} WHERE created_at < ?`).run(
        threshold.toISOString(),
      );
    },
  };
}

/** Creates the table and indexes if they do not exist. */
export function createSqliteSchema(
  db: SqliteDatabase,
  opts: SqliteOptions = {},
): void {
  const table = opts.tableName ?? "otp";
  db.exec(`CREATE TABLE IF NOT EXISTS ${table} (
    otp_id     TEXT PRIMARY KEY,
    otp        TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_${table}_otp ON ${table} (otp)`);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_${table}_created_at ON ${table} (created_at)`);
}
