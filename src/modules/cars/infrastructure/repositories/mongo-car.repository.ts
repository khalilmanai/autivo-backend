import { ConflictError } from '../../../../shared/errors/index.js';
import type { Car } from '../../domain/entities/car.entity.js';
import type { CarRepository } from '../../domain/repositories/car.repository.js';
import { CarModel } from '../models/car.model.js';
import { toDomainEntity, toNewDocument } from './car.mapper.js';

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: number }).code === 11000
  );
}

export class MongoCarRepository implements CarRepository {
  async findById(id: string): Promise<Car | null> {
    const document = await CarModel.findById(id).exec();
    return document ? toDomainEntity(document) : null;
  }

  async findByOwnerId(ownerId: string): Promise<Car[]> {
    const documents = await CarModel.find({ ownerId }).sort({ createdAt: -1 }).exec();
    return documents.map(toDomainEntity);
  }

  async findByVin(vin: string): Promise<Car | null> {
    if (!vin) return null;
    const document = await CarModel.findOne({ vin }).exec();
    return document ? toDomainEntity(document) : null;
  }

  async findByVinAndOwnerId(vin: string, ownerId: string): Promise<Car | null> {
    if (!vin) return null;
    const document = await CarModel.findOne({ vin, ownerId }).exec();
    return document ? toDomainEntity(document) : null;
  }

  async create(car: Car): Promise<Car> {
    try {
      const created = await CarModel.create(toNewDocument(car));
      return toDomainEntity(created);
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        throw new ConflictError('You already have a vehicle with this VIN in your garage', 'VIN_ALREADY_EXISTS_IN_GARAGE');
      }
      throw error;
    }
  }

  async save(car: Car): Promise<Car> {
    const data = car.toPersistence();
    try {
      await CarModel.updateOne(
        { _id: data.id },
        {
          $set: {
            ownerId: data.ownerId,
            make: data.make,
            model: data.model,
            year: data.year,
            fuelType: data.fuelType,
            transmission: data.transmission,
            mileage: data.mileage,
            color: data.color,
            colorName: data.colorName,
            vin: data.vin,
            licensePlate: data.licensePlate,
            engine: data.engine,
            status: data.status,
            image: data.image,
            serviceInterval: data.serviceInterval,
            identification: data.identification,
            updatedAt: data.updatedAt,
          },
        },
      ).exec();
      return car;
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        throw new ConflictError('You already have a vehicle with this VIN in your garage', 'VIN_ALREADY_EXISTS_IN_GARAGE');
      }
      throw error;
    }
  }

  async delete(id: string): Promise<void> {
    await CarModel.deleteOne({ _id: id }).exec();
  }
}
