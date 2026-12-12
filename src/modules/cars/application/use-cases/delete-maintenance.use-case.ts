import { NotFoundError, ForbiddenError } from '../../../../shared/errors/index.js';
import type { CarRepository } from '../../domain/repositories/car.repository.js';
import type { MaintenanceRepository } from '../../domain/repositories/maintenance.repository.js';

export class DeleteMaintenanceUseCase {
  constructor(
    private readonly maintenanceRepository: MaintenanceRepository,
    private readonly carRepository: CarRepository,
  ) {}

  async execute(carId: string, id: string, userId: string): Promise<void> {
    const car = await this.carRepository.findById(carId);
    if (!car) {
      throw new NotFoundError('Car not found', 'CAR_NOT_FOUND');
    }
    if (car.ownerId !== userId) {
      throw new ForbiddenError('You do not have access to this car', 'ACCESS_DENIED');
    }

    const maintenance = await this.maintenanceRepository.findByCarIdAndId(carId, id);
    if (!maintenance) {
      throw new NotFoundError('Maintenance record not found', 'MAINTENANCE_NOT_FOUND');
    }

    await this.maintenanceRepository.delete(id);
  }
}
