import type { CarPartRepository } from '../../domain/repositories/car-part.repository.js';
import type { CarRepository } from '../../../cars/domain/repositories/car.repository.js';
import { NotFoundError, ForbiddenError } from '../../../../shared/errors/index.js';

export class DeleteCarPartStatusUseCase {
  constructor(
    private readonly carPartRepository: CarPartRepository,
    private readonly carRepository: CarRepository,
  ) {}

  async execute(carId: string, partId: string, userId: string): Promise<void> {
    const car = await this.carRepository.findById(carId);
    if (!car) {
      throw new NotFoundError('Car not found', 'CAR_NOT_FOUND');
    }
    if (car.ownerId !== userId) {
      throw new ForbiddenError('Access denied', 'ACCESS_DENIED');
    }

    await this.carPartRepository.deleteByCarIdAndPartId(carId, partId);
  }
}
