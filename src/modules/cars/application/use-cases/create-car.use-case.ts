import { ConflictError, NotFoundError } from '../../../../shared/errors/index.js';
import type { UserRepository } from '../../../users/domain/repositories/user.repository.js';
import type { CarRepository } from '../../domain/repositories/car.repository.js';
import type { CreateCarInput } from '../dto/car-create.schema.js';
import { Car } from '../../domain/entities/car.entity.js';
import { toCarDto, type CarDto } from '../dto/car.dto.js';

interface CreateCarCommand extends CreateCarInput {
  ownerId: string;
}

export class CreateCarUseCase {
  constructor(
    private readonly carRepository: CarRepository,
    private readonly userRepository: UserRepository,
  ) {}

  async execute(command: CreateCarCommand): Promise<CarDto> {
    const owner = await this.userRepository.findById(command.ownerId);
    if (!owner) {
      throw new NotFoundError('User not found', 'USER_NOT_FOUND');
    }

    if (command.vin) {
      const existingByUser = await this.carRepository.findByVinAndOwnerId(command.vin, command.ownerId);
      if (existingByUser) {
        throw new ConflictError(
          'You already have a vehicle with this VIN in your garage',
          'VIN_ALREADY_EXISTS_IN_GARAGE',
        );
      }
    }

    const car = Car.create({
      ownerId: command.ownerId,
      make: command.make,
      model: command.model,
      year: command.year,
      fuelType: command.fuelType,
      transmission: command.transmission,
      mileage: command.mileage,
      color: command.color,
      colorName: command.colorName,
      vin: command.vin,
      licensePlate: command.licensePlate,
      engine: command.engine,
      status: command.status ?? 'active',
      image: command.image ?? undefined,
      serviceInterval: command.serviceInterval ?? 10000,
      identification: command.identification ? {
        method: command.identification.method,
        provider: command.identification.provider ?? null,
        confidence: command.identification.confidence,
        confirmedByUser: command.identification.confirmedByUser ?? true,
        confirmedAt: command.identification.confirmedAt ? new Date(command.identification.confirmedAt) : null,
      } : undefined,
    });

    const created = await this.carRepository.create(car);
    return toCarDto(created);
  }
}
