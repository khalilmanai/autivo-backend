import mongoose, { Schema, type HydratedDocument } from 'mongoose';

import {
  CAR_STATUS_VALUES,
  FUEL_TYPE_VALUES,
  type CarStatus,
  type FuelType,
} from '../../domain/value-objects/car.enums.js';

/**
 * Mongoose model — an infrastructure concern only.
 * It must never leak past the repository implementations.
 */
export interface IdentificationDocumentProps {
  method: 'VIN' | 'MANUAL';
  provider: string | null;
  confidence: 'HIGH' | 'MEDIUM' | 'LOW' | 'USER_PROVIDED';
  confirmedByUser: boolean;
  confirmedAt: Date | null;
}

export interface CarDocumentProps {
  _id: string;
  ownerId: string;
  make: string;
  model: string;
  year: number;
  fuelType: FuelType;
  transmission: string;
  mileage: number;
  color: string;
  colorName: string;
  vin: string;
  licensePlate: string;
  engine: string;
  status: CarStatus;
  image: string | null;
  serviceInterval: number;
  identification: IdentificationDocumentProps;
  createdAt: Date;
  updatedAt: Date;
}

export type CarDocument = HydratedDocument<CarDocumentProps>;

const carSchema = new Schema<CarDocumentProps>(
  {
    _id: { type: String, required: true },
    ownerId: { type: String, required: true, index: true },
    make: { type: String, required: true, trim: true },
    model: { type: String, required: true, trim: true },
    year: { type: Number, required: true },
    fuelType: { type: String, enum: [...FUEL_TYPE_VALUES], required: true },
    transmission: { type: String, required: true, trim: true },
    mileage: { type: Number, required: true, default: 0 },
    color: { type: String, required: true, trim: true },
    colorName: { type: String, required: true, trim: true },
    vin: { type: String, trim: true },
    licensePlate: { type: String, required: true, trim: true },
    engine: { type: String, required: true, trim: true },
    status: { type: String, enum: [...CAR_STATUS_VALUES], default: 'active' },
    image: { type: String, default: null },
    serviceInterval: { type: Number, required: true, default: 10000 },
    identification: {
      type: {
        method: { type: String, enum: ['VIN', 'MANUAL'], required: true },
        provider: { type: String, default: null },
        confidence: { type: String, enum: ['HIGH', 'MEDIUM', 'LOW', 'USER_PROVIDED'], required: true },
        confirmedByUser: { type: Boolean, default: true },
        confirmedAt: { type: Date, default: null },
      },
      required: true,
      default: () => ({
        method: 'MANUAL',
        provider: null,
        confidence: 'USER_PROVIDED',
        confirmedByUser: true,
        confirmedAt: null,
      }),
    },
  },
  { timestamps: true, versionKey: false },
);

carSchema.index(
  { vin: 1, ownerId: 1 },
  { unique: true, name: 'unique_vin_ownerId', partialFilterExpression: { vin: { $gt: '' } } },
);

export const CarModel = mongoose.model<CarDocumentProps>('Car', carSchema);
