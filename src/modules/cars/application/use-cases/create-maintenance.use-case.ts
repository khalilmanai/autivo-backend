import { NotFoundError, ForbiddenError } from '../../../../shared/errors/index.js';
import type { CarRepository } from '../../domain/repositories/car.repository.js';
import type { MaintenanceRepository } from '../../domain/repositories/maintenance.repository.js';
import { Maintenance } from '../../domain/entities/maintenance.entity.js';
import type { MaintenanceType } from '../../domain/value-objects/maintenance.enums.js';
import type { CreateMaintenanceInput } from '../dto/maintenance-create.schema.js';
import { toMaintenanceDto, type MaintenanceDto } from '../dto/maintenance.dto.js';

interface CreateMaintenanceCommand extends CreateMaintenanceInput {
  carId: string;
  ownerId: string;
}

export class CreateMaintenanceUseCase {
  constructor(
    private readonly maintenanceRepository: MaintenanceRepository,
    private readonly carRepository: CarRepository,
  ) {}

  async execute(command: CreateMaintenanceCommand): Promise<MaintenanceDto> {
    const car = await this.carRepository.findById(command.carId);
    if (!car) {
      throw new NotFoundError('Car not found', 'CAR_NOT_FOUND');
    }
    if (car.ownerId !== command.ownerId) {
      throw new ForbiddenError('You do not have access to this car', 'ACCESS_DENIED');
    }

    const maintenance = Maintenance.create({
      carId: command.carId,
      ownerId: command.ownerId,
      type: command.type as MaintenanceType,
      title: command.title,
      cost: command.cost,
      mileage: command.mileage,
      date: command.date ? new Date(command.date) : undefined,
      garage: command.garage,
      category: command.category,
      notes: command.notes,
      parts: command.parts,
      nextServiceMileage: command.nextServiceMileage,
    });

    const created = await this.maintenanceRepository.create(maintenance);
    return toMaintenanceDto(created);
  }
}
