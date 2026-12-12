import { VehicleConfigModel } from '../models/vehicle-config.model.js';
import type {
  VehicleConfigRepository,
  VehicleConfiguration,
  EngineConfig,
  TransmissionConfig,
} from '../../domain/repositories/vehicle-config.repository.js';
import type { VehicleCatalogProvider } from '../../domain/services/vehicle-catalog-provider.interface.js';

/** Earliest model year the catalog exposes when no configuration is seeded. */
const FALLBACK_MIN_YEAR = 1990;

export class MongoVehicleConfigRepository implements VehicleConfigRepository {
  constructor(private readonly catalogProvider: VehicleCatalogProvider) {}

  async findDistinctMakes(): Promise<string[]> {
    if (this.catalogProvider.isAvailable()) {
      const makes = await this.catalogProvider.getMakes();
      if (makes.length > 0) {
        return makes;
      }
    }
    const makes = await VehicleConfigModel.distinct('make');
    return makes.sort();
  }

  async findModelsByMake(make: string): Promise<string[]> {
    if (this.catalogProvider.isAvailable()) {
      const models = await this.catalogProvider.getModelsByMake(make);
      if (models.length > 0) {
        return models;
      }
    }
    const models = await VehicleConfigModel.distinct('model', {
      make: new RegExp(`^${make}$`, 'i'),
    });
    return models.sort();
  }

  async findByMakeModelYear(
    make: string,
    model: string,
    year: number,
  ): Promise<VehicleConfiguration[]> {
    const docs = await VehicleConfigModel.find({
      make: new RegExp(`^${make}$`, 'i'),
      model: new RegExp(`^${model}$`, 'i'),
      yearFrom: { $lte: year },
      yearTo: { $gte: year },
    }).lean();

    const results = docs.map((doc) => ({
      id: String(doc._id),
      make: doc.make,
      model: doc.model,
      yearFrom: doc.yearFrom,
      yearTo: doc.yearTo,
      engines: doc.engines,
      transmissions: doc.transmissions,
      market: doc.market,
    }));

    return results as VehicleConfiguration[];
  }

  async findEngines(
    make: string,
    model: string,
    year: number,
  ): Promise<EngineConfig[]> {
    const configs = await this.findByMakeModelYear(make, model, year);
    const engineMap = new Map<string, EngineConfig>();
    for (const config of configs) {
      for (const engine of config.engines) {
        engineMap.set(engine.name, engine);
      }
    }
    return Array.from(engineMap.values());
  }

  async findTransmissions(
    make: string,
    model: string,
    year: number,
  ): Promise<TransmissionConfig[]> {
    const configs = await this.findByMakeModelYear(make, model, year);
    const transMap = new Map<string, TransmissionConfig>();
    for (const config of configs) {
      for (const trans of config.transmissions) {
        transMap.set(trans.name, trans);
      }
    }
    return Array.from(transMap.values());
  }

  async findYears(make: string, model: string): Promise<number[]> {
    const docs = await VehicleConfigModel.find(
      {
        make: new RegExp(`^${make}$`, 'i'),
        model: new RegExp(`^${model}$`, 'i'),
      },
      { yearFrom: 1, yearTo: 1 },
    ).lean();

    const years = new Set<number>();
    for (const doc of docs) {
      const from = Math.max(doc.yearFrom, FALLBACK_MIN_YEAR);
      const to = Math.min(doc.yearTo, new Date().getFullYear() + 1);
      for (let year = from; year <= to; year += 1) {
        years.add(year);
      }
    }

    if (years.size === 0) {
      // No seed data for this model yet: still offer a usable range instead of
      // an empty picker that blocks the whole add-car flow.
      const latest = new Date().getFullYear() + 1;
      for (let year = latest; year >= FALLBACK_MIN_YEAR; year -= 1) {
        years.add(year);
      }
    }

    return Array.from(years).sort((a, b) => b - a);
  }
}