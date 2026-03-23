import type { OtpRecord, Repository } from "../types.js";

/** Minimal interface for a MongoDB Collection. */
export interface MongoCollection {
  updateOne(filter: object, update: object, options?: object): Promise<unknown>;
  findOne(filter: object): Promise<Record<string, unknown> | null>;
  deleteOne(filter: object): Promise<unknown>;
  deleteMany(filter: object): Promise<unknown>;
  createIndexes(indexes: object[]): Promise<unknown>;
}

/** Creates a MongoDB-backed Repository. */
export function createMongoRepository(collection: MongoCollection): Repository {
  return {
    async upsert(record) {
      await collection.updateOne(
        { otp_id: record.otpId },
        {
          $set: {
            otp_id: record.otpId,
            otp: record.otp,
            created_at: record.createdAt,
          },
        },
        { upsert: true },
      );
    },

    async findByOtp(otpHash) {
      const doc = await collection.findOne({ otp: otpHash });
      if (!doc) return null;
      return {
        otpId: doc.otp_id as string,
        otp: doc.otp as string,
        createdAt: new Date(doc.created_at as string),
      };
    },

    async deleteByOtpId(otpId) {
      await collection.deleteOne({ otp_id: otpId });
    },

    async deleteExpired(threshold) {
      await collection.deleteMany({ created_at: { $lt: threshold } });
    },
  };
}

/** Creates the required indexes on the collection. */
export async function createMongoSchema(
  collection: MongoCollection,
): Promise<void> {
  await collection.createIndexes([
    { key: { otp_id: 1 }, unique: true },
    { key: { otp: 1 } },
    { key: { created_at: 1 } },
  ]);
}
