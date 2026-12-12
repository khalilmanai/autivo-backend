import type { CarPart } from '../../domain/entities/car-part.entity.js';

export interface CarPartDto {
  id: string;
  carId: string;
  ownerId: string;
  partId: string;
  status: string;
  replacedAt: string | null;
  mileageAtReplacement: number | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Entity → API-safe DTO. */
export function toCarPartDto(carPart: CarPart): CarPartDto {
  const data = carPart.toPublic();
  return {
    id: data.id,
    carId: data.carId,
    ownerId: data.ownerId,
    partId: data.partId,
    status: data.status,
    replacedAt: data.replacedAt ? data.replacedAt.toISOString() : null,
    mileageAtReplacement: data.mileageAtReplacement,
    notes: data.notes,
    createdAt: data.createdAt,
    updatedAt: data.updatedAt,
  };
}
