import { NotFoundError, ForbiddenError } from '../../../../shared/errors/index.js';
import type { CarRepository } from '../../domain/repositories/car.repository.js';
import { toCarDto, type CarDto } from '../dto/car.dto.js';

export class GetCarUseCase {
  constructor(private readonly carRepository: CarRepository) {}

  async execute(carId: string, ownerId: string): Promise<CarDto> {
    const car = await this.carRepository.findById(carId);
    if (!car) {
      throw new NotFoundError('Car not found', 'CAR_NOT_FOUND');
    }
    if (car.ownerId !== ownerId) {
      throw new ForbiddenError('You do not have access to this car', 'FORBIDDEN');
    }
    return toCarDto(car);
  }
}
