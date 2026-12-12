import type { CarPart } from '../../domain/entities/car-part.entity.js';
import type { CarPartRepository } from '../../domain/repositories/car-part.repository.js';
import { CarPartModel } from '../models/car-part.model.js';
import { toDomainEntity, toNewDocument } from './car-part.mapper.js';

export class MongoCarPartRepository implements CarPartRepository {
  async findByCarId(carId: string): Promise<CarPart[]> {
    const documents = await CarPartModel.find({ carId }).sort({ partId: 1 }).exec();
    return documents.map(toDomainEntity);
  }

  async findByCarIdAndPartId(carId: string, partId: string): Promise<CarPart | null> {
    const document = await CarPartModel.findById(`${carId}:${partId}`).exec();
    return document ? toDomainEntity(document) : null;
  }

  async upsert(carPart: CarPart): Promise<CarPart> {
    const data = toNewDocument(carPart);
    const document = await CarPartModel.findOneAndUpdate(
      { _id: data._id },
      { $set: data },
      { upsert: true, new: true },
    ).exec();
    return toDomainEntity(document);
  }

  async deleteByCarIdAndPartId(carId: string, partId: string): Promise<void> {
    await CarPartModel.deleteOne({ _id: `${carId}:${partId}` }).exec();
  }

  async deleteAllByCarId(carId: string): Promise<void> {
    await CarPartModel.deleteMany({ carId }).exec();
  }
}
