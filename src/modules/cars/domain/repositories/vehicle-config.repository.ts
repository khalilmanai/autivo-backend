export interface EngineConfig {
  name: string;
  displacementCc: number;
  cylinders: number;
  powerHp: number;
  fuelType: string;
}

export interface TransmissionConfig {
  name: string;
  type: string;
  gears: number;
}

export interface VehicleConfiguration {
  id: string;
  make: string;
  model: string;
  yearFrom: number;
  yearTo: number;
  engines: EngineConfig[];
  transmissions: TransmissionConfig[];
  market: string;
}

export interface VehicleConfigRepository {
  findDistinctMakes(): Promise<string[]>;
  findModelsByMake(make: string): Promise<string[]>;
  findByMakeModelYear(make: string, model: string, year: number): Promise<VehicleConfiguration[]>;
  findEngines(make: string, model: string, year: number): Promise<EngineConfig[]>;
  findTransmissions(make: string, model: string, year: number): Promise<TransmissionConfig[]>;
  /**
   * Model years the catalog actually covers for a make/model, newest first.
   * Falls back to a sensible production range when nothing is seeded yet so
   * the catalog picker can never dead-end on an empty year sheet.
   */
  findYears(make: string, model: string): Promise<number[]>;
}
