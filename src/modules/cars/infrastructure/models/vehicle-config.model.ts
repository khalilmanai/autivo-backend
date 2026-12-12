import mongoose, { Schema, type HydratedDocument } from 'mongoose';

export interface EngineConfig {
  name: string;
  displacementCc: number;
  cylinders: number;
  powerHp: number;
  fuelType: string;
}

export interface TransmissionConfig {
  name: string;
  type: string;
  gears: number;
}

export interface VehicleConfigDocumentProps {
  _id: string;
  make: string;
  model: string;
  yearFrom: number;
  yearTo: number;
  engines: EngineConfig[];
  transmissions: TransmissionConfig[];
  market: string;
  createdAt: Date;
  updatedAt: Date;
}

export type VehicleConfigDocument = HydratedDocument<VehicleConfigDocumentProps>;

const engineConfigSchema = new Schema<EngineConfig>(
  {
    name: { type: String, required: true },
    displacementCc: { type: Number, required: true },
    cylinders: { type: Number, required: true },
    powerHp: { type: Number, required: true },
    fuelType: { type: String, required: true },
  },
  { _id: false },
);

const transmissionConfigSchema = new Schema<TransmissionConfig>(
  {
    name: { type: String, required: true },
    type: { type: String, required: true },
    gears: { type: Number, required: true },
  },
  { _id: false },
);

const vehicleConfigSchema = new Schema<VehicleConfigDocumentProps>(
  {
    _id: { type: String, required: true },
    make: { type: String, required: true, trim: true, index: true },
    model: { type: String, required: true, trim: true, index: true },
    yearFrom: { type: Number, required: true },
    yearTo: { type: Number, required: true },
    engines: { type: [engineConfigSchema], default: [] },
    transmissions: { type: [transmissionConfigSchema], default: [] },
    market: { type: String, default: 'Global' },
  },
  { timestamps: true, versionKey: false },
);

vehicleConfigSchema.index({ make: 1, model: 1, yearFrom: 1, yearTo: 1 });

export const VehicleConfigModel = mongoose.model<VehicleConfigDocumentProps>(
  'VehicleConfig',
  vehicleConfigSchema,
);
