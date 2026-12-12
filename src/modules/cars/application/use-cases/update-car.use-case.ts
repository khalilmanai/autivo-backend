import { NotFoundError, ForbiddenError } from '../../../../shared/errors/index.js';
import type { CarRepository } from '../../domain/repositories/car.repository.js';
import type { UpdateCarInput } from '../dto/car-create.schema.js';
import { toCarDto, type CarDto } from '../dto/car.dto.js';

export class UpdateCarUseCase {
  constructor(private readonly carRepository: CarRepository) {}

  async execute(carId: string, ownerId: string, patch: UpdateCarInput): Promise<CarDto> {
    const car = await this.carRepository.findById(carId);
    if (!car) {
      throw new NotFoundError('Car not found', 'CAR_NOT_FOUND');
    }
    if (car.ownerId !== ownerId) {
      throw new ForbiddenError('You do not have access to this car', 'FORBIDDEN');
    }

    car.updateProfile({
      make: patch.make,
      model: patch.model,
      year: patch.year,
      fuelType: patch.fuelType,
      transmission: patch.transmission,
      color: patch.color,
      colorName: patch.colorName,
      vin: patch.vin,
      licensePlate: patch.licensePlate,
      engine: patch.engine,
      image: patch.image,
    });

    if (patch.mileage !== undefined) {
      car.updateMileage(patch.mileage);
    }
    if (patch.serviceInterval !== undefined) {
      car.updateServiceInterval(patch.serviceInterval);
    }
    if (patch.status !== undefined) {
      switch (patch.status) {
        case 'inactive':
          car.deactivate();
          break;
        case 'maintenance':
          car.markMaintenanceDue();
          break;
        case 'active':
          car.reactivate();
          break;
      }
    }

    if (patch.identification !== undefined) {
      car.updateIdentification({
        method: patch.identification.method,
        provider: patch.identification.provider,
        confidence: patch.identification.confidence,
        confirmedByUser: patch.identification.confirmedByUser,
        confirmedAt:
          patch.identification.confirmedAt === undefined
            ? undefined
            : patch.identification.confirmedAt === null
              ? null
              : new Date(patch.identification.confirmedAt),
      });
    }

    const saved = await this.carRepository.save(car);
    return toCarDto(saved);
  }
}
