import type { Maintenance } from '../entities/maintenance.entity.js';

/**
 * Persistence contract for the Maintenance sub-module.
 * Implemented by infrastructure (MongoDB/Mongoose).
 */
export interface MaintenanceRepository {
  findByCarId(carId: string): Promise<Maintenance[]>;
  findByCarIdAndId(carId: string, id: string): Promise<Maintenance | null>;
  create(maintenance: Maintenance): Promise<Maintenance>;
  save(maintenance: Maintenance): Promise<Maintenance>;
  delete(id: string): Promise<void>;
  deleteAllByCarId(carId: string): Promise<void>;
}
