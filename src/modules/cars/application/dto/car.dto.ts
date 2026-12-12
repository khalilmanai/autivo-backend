import type { Car } from '../../domain/entities/car.entity.js';

export interface CarDto {
  id: string;
  ownerId: string;
  make: string;
  model: string;
  year: number;
  fuelType: string;
  transmission: string;
  mileage: number;
  color: string;
  colorName: string;
  vin: string;
  licensePlate: string;
  engine: string;
  status: string;
  statusLabel: string;
  fuelLabel: string;
  image: string | null;
  serviceInterval: number;
  identification: {
    method: string;
    provider: string | null;
    confidence: string;
    confirmedByUser: boolean;
    confirmedAt: string | null;
  };
  createdAt: string;
  updatedAt: string;
}

/** Entity → API-safe DTO. */
export function toCarDto(car: Car): CarDto {
  const data = car.toPublic();
  const id = car.identification;
  return {
    id: data.id,
    ownerId: data.ownerId,
    make: data.make,
    model: data.model,
    year: data.year,
    fuelType: data.fuelType,
    transmission: data.transmission,
    mileage: data.mileage,
    color: data.color,
    colorName: data.colorName,
    vin: data.vin,
    licensePlate: data.licensePlate,
    engine: data.engine,
    status: data.status,
    statusLabel: car.statusLabel,
    fuelLabel: car.fuelLabel,
    image: data.image ?? null,
    serviceInterval: data.serviceInterval,
    identification: {
      method: id.method,
      provider: id.provider,
      confidence: id.confidence,
      confirmedByUser: id.confirmedByUser,
      confirmedAt: id.confirmedAt?.toISOString() ?? null,
    },
    createdAt: data.createdAt.toISOString(),
    updatedAt: data.updatedAt.toISOString(),
  };
}
