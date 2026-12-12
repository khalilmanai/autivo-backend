import type { CarPartRepository } from '../../domain/repositories/car-part.repository.js';
import type { CarRepository } from '../../../cars/domain/repositories/car.repository.js';
import { toCarPartDto, type CarPartDto } from '../dto/car-part.dto.js';
import { NotFoundError, ForbiddenError } from '../../../../shared/errors/index.js';

export class GetCarPartsUseCase {
  constructor(
    private readonly carPartRepository: CarPartRepository,
    private readonly carRepository: CarRepository,
  ) {}

  async execute(carId: string, userId: string): Promise<CarPartDto[]> {
    const car = await this.carRepository.findById(carId);
    if (!car) {
      throw new NotFoundError('Car not found', 'CAR_NOT_FOUND');
    }
    if (car.ownerId !== userId) {
      throw new ForbiddenError('Access denied', 'ACCESS_DENIED');
    }

    const parts = await this.carPartRepository.findByCarId(carId);
    return parts.map(toCarPartDto);
  }
}
