import type { Maintenance } from '../../domain/entities/maintenance.entity.js';

export interface MaintenanceDto {
  id: string;
  carId: string;
  ownerId: string;
  type: string;
  title: string;
  cost: number;
  mileage: number | null;
  date: string;
  garage: string | null;
  category: string | null;
  notes: string | null;
  parts: string[];
  nextServiceMileage: number | null;
  createdAt: string;
  updatedAt: string;
}

/** Entity → API-safe DTO. */
export function toMaintenanceDto(m: Maintenance): MaintenanceDto {
  const data = m.toPublic();
  return {
    id: data.id,
    carId: data.carId,
    ownerId: data.ownerId,
    type: data.type,
    title: data.title,
    cost: data.cost,
    mileage: data.mileage,
    date: data.date,
    garage: data.garage,
    category: data.category,
    notes: data.notes,
    parts: data.parts,
    nextServiceMileage: data.nextServiceMileage,
    createdAt: data.createdAt,
    updatedAt: data.updatedAt,
  };
}
