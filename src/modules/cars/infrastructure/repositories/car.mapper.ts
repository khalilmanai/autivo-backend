import { Car } from '../../domain/entities/car.entity.js';
import type { CarDocument, CarDocumentProps } from '../models/car.model.js';

/** Mongo document → domain entity. */
export function toDomainEntity(document: CarDocument): Car {
  return Car.reconstruct({
    id: String(document._id),
    ownerId: document.ownerId,
    make: document.make,
    model: document.model,
    year: document.year,
    fuelType: document.fuelType,
    transmission: document.transmission,
    mileage: document.mileage,
    color: document.color,
    colorName: document.colorName,
    vin: document.vin,
    licensePlate: document.licensePlate,
    engine: document.engine,
    status: document.status,
    image: document.image ?? null,
    serviceInterval: document.serviceInterval,
    identification: document.identification ? {
      method: document.identification.method,
      provider: document.identification.provider,
      confidence: document.identification.confidence,
      confirmedByUser: document.identification.confirmedByUser,
      confirmedAt: document.identification.confirmedAt,
    } : undefined,
    createdAt: document.createdAt,
    updatedAt: document.updatedAt,
  });
}

/** Domain entity → insertable document shape. */
export function toNewDocument(car: Car): CarDocumentProps {
  const data = car.toPersistence();
  return {
    _id: data.id,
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
    image: data.image ?? null,
    serviceInterval: data.serviceInterval,
    identification: data.identification ? {
      method: data.identification.method,
      provider: data.identification.provider,
      confidence: data.identification.confidence,
      confirmedByUser: data.identification.confirmedByUser,
      confirmedAt: data.identification.confirmedAt,
    } : {
      method: 'MANUAL',
      provider: null,
      confidence: 'USER_PROVIDED',
      confirmedByUser: true,
      confirmedAt: null,
    },
    createdAt: data.createdAt,
    updatedAt: data.updatedAt,
  };
}
