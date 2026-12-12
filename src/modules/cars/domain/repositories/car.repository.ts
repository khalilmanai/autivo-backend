import type { Car } from '../entities/car.entity.js';

/**
 * Persistence contract for the Cars module.
 * Implemented by infrastructure (MongoDB/Mongoose); consumers depend on
 * this interface only.
 */
export interface CarRepository {
  findById(id: string): Promise<Car | null>;
  findByOwnerId(ownerId: string): Promise<Car[]>;
  findByVin(vin: string): Promise<Car | null>;
  findByVinAndOwnerId(vin: string, ownerId: string): Promise<Car | null>;
  create(car: Car): Promise<Car>;
  save(car: Car): Promise<Car>;
  delete(id: string): Promise<void>;
}
