import type { CarPart } from '../entities/car-part.entity.js';

/**
 * Persistence contract for the CarPart sub-module.
 * Implemented by infrastructure (MongoDB/Mongoose).
 */
export interface CarPartRepository {
  findByCarId(carId: string): Promise<CarPart[]>;
  findByCarIdAndPartId(carId: string, partId: string): Promise<CarPart | null>;
  upsert(carPart: CarPart): Promise<CarPart>;
  deleteByCarIdAndPartId(carId: string, partId: string): Promise<void>;
  deleteAllByCarId(carId: string): Promise<void>;
}
