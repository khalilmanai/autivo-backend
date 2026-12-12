export interface CatalogMake {
  makeId: number;
  makeName: string;
}

export interface CatalogModel {
  modelId: number;
  modelName: string;
  makeId: number;
  makeName: string;
}

/**
 * Provider for the vehicle catalog (makes, models, configurations).
 *
 * The contract is intentionally simple: makes and models are returned as
 * plain string arrays so that both the NHTSA external API and the local
 * VehicleConfigModel can satisfy the same contract without conversion
   complexity.  The controller / view-model layer works with the raw names
   and does any enum‑lookup or formatting itself.
 */
export interface VehicleCatalogProvider {
  getMakes(): Promise<string[]>;
  getModelsByMake(makeName: string): Promise<string[]>;
  isAvailable(): boolean;
}