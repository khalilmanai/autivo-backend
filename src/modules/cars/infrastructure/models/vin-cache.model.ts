import mongoose, { Schema, type HydratedDocument } from 'mongoose';

export interface VinCacheDocumentProps {
  _id: string;
  vin: string;
  result: Record<string, unknown>;
  source: string;
  createdAt: Date;
}

export type VinCacheDocument = HydratedDocument<VinCacheDocumentProps>;

const vinCacheSchema = new Schema<VinCacheDocumentProps>(
  {
    _id: { type: String, required: true },
    vin: { type: String, required: true, unique: true, index: true },
    result: { type: Schema.Types.Mixed, required: true },
    source: { type: String, required: true },
  },
  { timestamps: true, versionKey: false },
);

vinCacheSchema.index({ createdAt: 1 }, { expireAfterSeconds: 86400 });

export const VinCacheModel = mongoose.model<VinCacheDocumentProps>('VinCache', vinCacheSchema);
