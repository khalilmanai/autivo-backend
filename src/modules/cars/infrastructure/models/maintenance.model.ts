import mongoose, { Schema, type HydratedDocument } from 'mongoose';

import {
  MAINTENANCE_TYPE_VALUES,
  type MaintenanceType,
} from '../../domain/value-objects/maintenance.enums.js';

export interface MaintenanceDocumentProps {
  _id: string;
  carId: string;
  ownerId: string;
  type: MaintenanceType;
  title: string;
  cost: number;
  mileage: number | null;
  date: Date;
  garage: string | null;
  category: string | null;
  notes: string | null;
  parts: string[];
  nextServiceMileage: number | null;
  createdAt: Date;
  updatedAt: Date;
}

export type MaintenanceDocument = HydratedDocument<MaintenanceDocumentProps>;

const maintenanceSchema = new Schema<MaintenanceDocumentProps>(
  {
    _id: { type: String, required: true },
    carId: { type: String, required: true, index: true },
    ownerId: { type: String, required: true, index: true },
    type: { type: String, enum: [...MAINTENANCE_TYPE_VALUES], required: true },
    title: { type: String, required: true, trim: true },
    cost: { type: Number, required: true, default: 0 },
    mileage: { type: Number, default: null },
    date: { type: Date, required: true, default: Date.now },
    garage: { type: String, default: null, trim: true },
    category: { type: String, default: null, trim: true },
    notes: { type: String, default: null },
    parts: { type: [String], default: [] },
    nextServiceMileage: { type: Number, default: null },
  },
  { timestamps: true, versionKey: false },
);

export const MaintenanceModel = mongoose.model<MaintenanceDocumentProps>(
  'Maintenance',
  maintenanceSchema,
);
