import { CarPart } from '../../domain/entities/car-part.entity.js';
import type { CarPartRepository } from '../../domain/repositories/car-part.repository.js';
import type { CarRepository } from '../../../cars/domain/repositories/car.repository.js';
import type { UpsertCarPartInput } from '../dto/car-part.schema.js';
import { toCarPartDto, type CarPartDto } from '../dto/car-part.dto.js';
import { NotFoundError, ForbiddenError } from '../../../../shared/errors/index.js';

export class UpsertCarPartStatusUseCase {
  constructor(
    private readonly carPartRepository: CarPartRepository,
    private readonly carRepository: CarRepository,
  ) {}

  async execute(
    carId: string,
    partId: string,
    userId: string,
    input: UpsertCarPartInput,
  ): Promise<CarPartDto> {
    const car = await this.carRepository.findById(carId);
    if (!car) {
      throw new NotFoundError('Car not found', 'CAR_NOT_FOUND');
    }
    if (car.ownerId !== userId) {
      throw new ForbiddenError('Access denied', 'ACCESS_DENIED');
    }

    const existing = await this.carPartRepository.findByCarIdAndPartId(carId, partId);

    if (existing) {
      existing.updateStatus(input.status, {
        replacedAt: input.replacedAt ? new Date(input.replacedAt) : undefined,
        mileageAtReplacement: input.mileageAtReplacement ?? undefined,
        notes: input.notes ?? undefined,
      });
      const saved = await this.carPartRepository.upsert(existing);
      return toCarPartDto(saved);
    }

    const carPart = CarPart.create({
      carId,
      ownerId: userId,
      partId,
      status: input.status,
      replacedAt: input.replacedAt ? new Date(input.replacedAt) : undefined,
      mileageAtReplacement: input.mileageAtReplacement ?? undefined,
      notes: input.notes ?? undefined,
    });

    const created = await this.carPartRepository.upsert(carPart);
    return toCarPartDto(created);
  }
}
