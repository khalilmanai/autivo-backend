import type {
  CreateRefreshTokenSessionData,
  RefreshTokenRepository,
  RefreshTokenSession,
} from '../../domain/repositories/refresh-token.repository.js';
import { RefreshTokenModel, type RefreshTokenDocument } from '../models/refresh-token.model.js';

function toSession(document: RefreshTokenDocument): RefreshTokenSession {
  return {
    id: String(document._id),
    userId: document.userId,
    tokenHash: document.tokenHash,
    expiresAt: document.expiresAt,
    revokedAt: document.revokedAt ?? null,
    createdAt: document.createdAt,
  };
}

export class MongoRefreshTokenRepository implements RefreshTokenRepository {
  async create(data: CreateRefreshTokenSessionData): Promise<RefreshTokenSession> {
    const created = await RefreshTokenModel.create({
      userId: data.userId,
      tokenHash: data.tokenHash,
      expiresAt: data.expiresAt,
      revokedAt: null,
    });
    return toSession(created);
  }

  async findByTokenHash(tokenHash: string): Promise<RefreshTokenSession | null> {
    const document = await RefreshTokenModel.findOne({ tokenHash }).exec();
    return document ? toSession(document) : null;
  }

  async revokeById(id: string): Promise<void> {
    await RefreshTokenModel.updateOne(
      { _id: id, revokedAt: null },
      { $set: { revokedAt: new Date() } },
    ).exec();
  }

  async revokeAllForUser(userId: string, exceptId?: string): Promise<void> {
    const filter: Record<string, unknown> = { userId, revokedAt: null };
    if (exceptId) {
      filter._id = { $ne: exceptId };
    }
    await RefreshTokenModel.updateMany(filter, { $set: { revokedAt: new Date() } }).exec();
  }
}
