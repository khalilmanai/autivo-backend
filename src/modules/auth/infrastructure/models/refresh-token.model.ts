import mongoose, { Schema, type HydratedDocument } from 'mongoose';

export interface RefreshTokenDocumentProps {
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  revokedAt: Date | null;
  createdAt: Date;
}

export type RefreshTokenDocument = HydratedDocument<RefreshTokenDocumentProps>;

const refreshTokenSchema = new Schema<RefreshTokenDocumentProps>(
  {
    userId: { type: String, required: true, index: true },
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false },
);

// TTL index — expired sessions are garbage-collected by MongoDB itself.
refreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const RefreshTokenModel = mongoose.model<RefreshTokenDocumentProps>(
  'RefreshToken',
  refreshTokenSchema,
);
