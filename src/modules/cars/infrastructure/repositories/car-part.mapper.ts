import { CarPart } from '../../domain/entities/car-part.entity.js';
import type { CarPartDocument, CarPartDocumentProps } from '../models/car-part.model.js';

/** Mongo document → domain entity. */
export function toDomainEntity(document: CarPartDocument): CarPart {
  return CarPart.reconstruct({
    id: String(document._id),
    carId: document.carId,
    ownerId: document.ownerId,
    partId: document.partId,
    status: document.status,
    replacedAt: document.replacedAt ?? undefined,
    mileageAtReplacement: document.mileageAtReplacement ?? undefined,
    notes: document.notes ?? undefined,
    createdAt: document.createdAt,
    updatedAt: document.updatedAt,
  });
}

/** Domain entity → insertable document shape. */
export function toNewDocument(carPart: CarPart): CarPartDocumentProps {
  const data = carPart.toPersistence();
  return {
    _id: data.id,
    carId: data.carId,
    ownerId: data.ownerId,
    partId: data.partId,
    status: data.status,
    replacedAt: data.replacedAt,
    mileageAtReplacement: data.mileageAtReplacement,
    notes: data.notes,
    createdAt: data.createdAt,
    updatedAt: data.updatedAt,
  };
}
