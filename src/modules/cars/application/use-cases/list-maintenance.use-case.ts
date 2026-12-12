import { NotFoundError, ForbiddenError } from '../../../../shared/errors/index.js';
import type { CarRepository } from '../../domain/repositories/car.repository.js';
import type { MaintenanceRepository } from '../../domain/repositories/maintenance.repository.js';
import { toMaintenanceDto, type MaintenanceDto } from '../dto/maintenance.dto.js';

export class ListMaintenanceUseCase {
  constructor(
    private readonly maintenanceRepository: MaintenanceRepository,
    private readonly carRepository: CarRepository,
  ) {}

  async execute(carId: string, userId: string): Promise<MaintenanceDto[]> {
    const car = await this.carRepository.findById(carId);
    if (!car) {
      throw new NotFoundError('Car not found', 'CAR_NOT_FOUND');
    }
    if (car.ownerId !== userId) {
      throw new ForbiddenError('You do not have access to this car', 'ACCESS_DENIED');
    }

    const records = await this.maintenanceRepository.findByCarId(carId);
    return records.map(toMaintenanceDto);
  }
}
