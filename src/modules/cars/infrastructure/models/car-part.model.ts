import mongoose, { Schema, type HydratedDocument } from 'mongoose';

import { PART_STATUS_VALUES, type PartStatus } from '../../domain/value-objects/part-status.vo.js';

export interface CarPartDocumentProps {
  _id: string;
  carId: string;
  ownerId: string;
  partId: string;
  status: PartStatus;
  replacedAt: Date | null;
  mileageAtReplacement: number | null;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export type CarPartDocument = HydratedDocument<CarPartDocumentProps>;

const carPartSchema = new Schema<CarPartDocumentProps>(
  {
    _id: { type: String, required: true },
    carId: { type: String, required: true, index: true },
    ownerId: { type: String, required: true, index: true },
    partId: { type: String, required: true },
    status: { type: String, enum: [...PART_STATUS_VALUES], required: true },
    replacedAt: { type: Date, default: null },
    mileageAtReplacement: { type: Number, default: null },
    notes: { type: String, default: null },
  },
  { timestamps: true, versionKey: false },
);

// Compound unique index: one entry per car+part
carPartSchema.index({ carId: 1, partId: 1 }, { unique: true });

export const CarPartModel = mongoose.model<CarPartDocumentProps>('CarPart', carPartSchema);
