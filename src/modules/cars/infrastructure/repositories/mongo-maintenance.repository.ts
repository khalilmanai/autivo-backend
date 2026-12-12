import type { Maintenance } from '../../domain/entities/maintenance.entity.js';
import type { MaintenanceRepository } from '../../domain/repositories/maintenance.repository.js';
import { MaintenanceModel, type MaintenanceDocumentProps } from '../models/maintenance.model.js';
import { toDomainEntity, toNewDocument } from './maintenance.mapper.js';

export class MongoMaintenanceRepository implements MaintenanceRepository {
  async findByCarId(carId: string): Promise<Maintenance[]> {
    const docs = await MaintenanceModel.find({ carId }).sort({ date: -1 }).lean<MaintenanceDocumentProps[]>();
    return docs.map((doc) => toDomainEntity(doc as any));
  }

  async findByCarIdAndId(carId: string, id: string): Promise<Maintenance | null> {
    const doc = await MaintenanceModel.findOne({ _id: id, carId }).lean<MaintenanceDocumentProps>();
    if (!doc) return null;
    return toDomainEntity(doc as any);
  }

  async create(maintenance: Maintenance): Promise<Maintenance> {
    const newDoc = toNewDocument(maintenance);
    await MaintenanceModel.create(newDoc);
    return maintenance;
  }

  async save(maintenance: Maintenance): Promise<Maintenance> {
    const data = maintenance.toPersistence();
    await MaintenanceModel.findOneAndUpdate(
      { _id: data.id, carId: data.carId },
      { $set: { ...data } },
      { new: true },
    );
    return maintenance;
  }

  async delete(id: string): Promise<void> {
    await MaintenanceModel.findByIdAndDelete(id);
  }

  async deleteAllByCarId(carId: string): Promise<void> {
    await MaintenanceModel.deleteMany({ carId });
  }
}
