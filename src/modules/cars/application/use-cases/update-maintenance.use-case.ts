import { NotFoundError, ForbiddenError } from '../../../../shared/errors/index.js';
import type { CarRepository } from '../../domain/repositories/car.repository.js';
import type { MaintenanceRepository } from '../../domain/repositories/maintenance.repository.js';
import type { MaintenanceType } from '../../domain/value-objects/maintenance.enums.js';
import type { UpdateMaintenanceInput } from '../dto/maintenance-create.schema.js';
import { toMaintenanceDto, type MaintenanceDto } from '../dto/maintenance.dto.js';

export class UpdateMaintenanceUseCase {
  constructor(
    private readonly maintenanceRepository: MaintenanceRepository,
    private readonly carRepository: CarRepository,
  ) {}

  async execute(carId: string, id: string, userId: string, input: UpdateMaintenanceInput): Promise<MaintenanceDto> {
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

    maintenance.updateProfile({
      type: input.type as MaintenanceType | undefined,
      title: input.title,
      cost: input.cost,
      mileage: input.mileage,
      date: input.date ? new Date(input.date) : undefined,
      garage: input.garage,
      category: input.category,
      notes: input.notes,
      parts: input.parts,
      nextServiceMileage: input.nextServiceMileage,
    });

    const saved = await this.maintenanceRepository.save(maintenance);
    return toMaintenanceDto(saved);
  }
}
