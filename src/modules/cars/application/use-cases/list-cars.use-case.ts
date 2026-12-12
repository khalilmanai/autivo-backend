import type { CarRepository } from '../../domain/repositories/car.repository.js';
import { toCarDto, type CarDto } from '../dto/car.dto.js';

export class ListCarsUseCase {
  constructor(private readonly carRepository: CarRepository) {}

  async execute(ownerId: string): Promise<CarDto[]> {
    const cars = await this.carRepository.findByOwnerId(ownerId);
    return cars.map(toCarDto);
  }
}
