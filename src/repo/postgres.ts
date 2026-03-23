import type { OtpRecord, Repository } from "../types.js";

/** Minimal interface for a pg Pool or Client. */
export interface PgClient {
  query(text: string, values?: unknown[]): Promise<{ rows: Record<string, unknown>[] }>;
}

export interface PostgresOptions {
  tableName?: string;
}

/** Creates a PostgreSQL-backed Repository. */
export function createPostgresRepository(
  client: PgClient,
  opts: PostgresOptions = {},
): Repository {
  const table = opts.tableName ?? "otp";

  return {
    async upsert(record) {
      await client.query(
        `INSERT INTO ${table} (otp_id, otp, created_at) VALUES ($1, $2, $3)
         ON CONFLICT (otp_id) DO UPDATE SET otp = $2, created_at = $3`,
        [record.otpId, record.otp, record.createdAt],
      );
    },

    async findByOtp(otpHash) {
      const { rows } = await client.query(
        `SELECT otp_id, otp, created_at FROM ${table} WHERE otp = $1`,
        [otpHash],
      );
      if (rows.length === 0) return null;
      const row = rows[0];
      return {
        otpId: row.otp_id as string,
        otp: row.otp as string,
        createdAt: new Date(row.created_at as string),
      };
    },

    async deleteByOtpId(otpId) {
      await client.query(`DELETE FROM ${table} WHERE otp_id = $1`, [otpId]);
    },

    async deleteExpired(threshold) {
      await client.query(`DELETE FROM ${table} WHERE created_at < $1`, [threshold]);
    },
  };
}

/** Creates the table and indexes if they do not exist. */
export async function createPostgresSchema(
  client: PgClient,
  opts: PostgresOptions = {},
): Promise<void> {
  const table = opts.tableName ?? "otp";
  await client.query(`CREATE TABLE IF NOT EXISTS ${table} (
    otp_id     TEXT PRIMARY KEY,
    otp        TEXT NOT NULL,
    created_at TIMESTAMP NOT NULL
  )`);
  await client.query(`CREATE INDEX IF NOT EXISTS idx_${table}_otp ON ${table} (otp)`);
  await client.query(`CREATE INDEX IF NOT EXISTS idx_${table}_created_at ON ${table} (created_at)`);
}
