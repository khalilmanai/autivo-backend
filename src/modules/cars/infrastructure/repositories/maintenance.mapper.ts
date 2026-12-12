import { Maintenance } from '../../domain/entities/maintenance.entity.js';
import type { MaintenanceDocument, MaintenanceDocumentProps } from '../models/maintenance.model.js';

/** Mongo document → domain entity. */
export function toDomainEntity(document: MaintenanceDocument): Maintenance {
  return Maintenance.reconstruct({
    id: String(document._id),
    carId: document.carId,
    ownerId: document.ownerId,
    type: document.type,
    title: document.title,
    cost: document.cost,
    mileage: document.mileage ?? undefined,
    date: document.date,
    garage: document.garage ?? undefined,
    category: document.category ?? undefined,
    notes: document.notes ?? undefined,
    parts: document.parts,
    nextServiceMileage: document.nextServiceMileage ?? undefined,
    createdAt: document.createdAt,
    updatedAt: document.updatedAt,
  });
}

/** Domain entity → insertable document shape. */
export function toNewDocument(maintenance: Maintenance): MaintenanceDocumentProps {
  const data = maintenance.toPersistence();
  return {
    _id: data.id,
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
