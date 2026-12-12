import { NotFoundError, ForbiddenError } from '../../../../shared/errors/index.js';
import type { CarRepository } from '../../domain/repositories/car.repository.js';

export class DeleteCarUseCase {
  constructor(private readonly carRepository: CarRepository) {}

  async execute(carId: string, ownerId: string): Promise<void> {
    const car = await this.carRepository.findById(carId);
    if (!car) {
      throw new NotFoundError('Car not found', 'CAR_NOT_FOUND');
    }
    if (car.ownerId !== ownerId) {
      throw new ForbiddenError('You do not have access to this car', 'FORBIDDEN');
    }
    await this.carRepository.delete(carId);
  }
}
