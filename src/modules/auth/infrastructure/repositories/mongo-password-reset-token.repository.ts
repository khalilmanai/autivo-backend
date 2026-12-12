import type {
  CreatePasswordResetTokenData,
  PasswordResetTokenRecord,
  PasswordResetTokenRepository,
} from '../../domain/repositories/password-reset-token.repository.js';
import {
  PasswordResetTokenModel,
  type PasswordResetTokenDocument,
} from '../models/password-reset-token.model.js';

function toRecord(document: PasswordResetTokenDocument): PasswordResetTokenRecord {
  return {
    id: String(document._id),
    userId: document.userId,
    tokenHash: document.tokenHash,
    expiresAt: document.expiresAt,
    usedAt: document.usedAt ?? null,
    createdAt: document.createdAt,
  };
}

export class MongoPasswordResetTokenRepository implements PasswordResetTokenRepository {
  async create(data: CreatePasswordResetTokenData): Promise<PasswordResetTokenRecord> {
    const created = await PasswordResetTokenModel.create({
      userId: data.userId,
      tokenHash: data.tokenHash,
      expiresAt: data.expiresAt,
      usedAt: null,
    });
    return toRecord(created);
  }

  async findByTokenHash(tokenHash: string): Promise<PasswordResetTokenRecord | null> {
    const document = await PasswordResetTokenModel.findOne({ tokenHash }).exec();
    return document ? toRecord(document) : null;
  }

  async markUsed(id: string): Promise<void> {
    await PasswordResetTokenModel.updateOne(
      { _id: id, usedAt: null },
      { $set: { usedAt: new Date() } },
    ).exec();
  }

  async invalidateAllForUser(userId: string): Promise<void> {
    await PasswordResetTokenModel.updateMany(
      { userId, usedAt: null },
      { $set: { usedAt: new Date() } },
    ).exec();
  }
}
