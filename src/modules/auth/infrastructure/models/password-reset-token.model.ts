import mongoose, { Schema, type HydratedDocument } from 'mongoose';

export interface PasswordResetTokenDocumentProps {
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  usedAt: Date | null;
  createdAt: Date;
}

export type PasswordResetTokenDocument = HydratedDocument<PasswordResetTokenDocumentProps>;

const passwordResetTokenSchema = new Schema<PasswordResetTokenDocumentProps>(
  {
    userId: { type: String, required: true, index: true },
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true },
    usedAt: { type: Date, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false },
);

passwordResetTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const PasswordResetTokenModel = mongoose.model<PasswordResetTokenDocumentProps>(
  'PasswordResetToken',
  passwordResetTokenSchema,
);
