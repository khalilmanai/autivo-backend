export type VinConfidence = 'HIGH' | 'MEDIUM' | 'LOW';

export interface VinSuggestion {
  name: string;
  detail?: string;
}

export interface VinDecodeResult {
  vin: string;
  make: string;
  model: string;
  year: number;
  fuelType: 'gasoline' | 'diesel' | 'electric' | 'hybrid' | 'flex_fuel';
  fuelLabel: string;
  transmission: string;
  bodyClass: string;
  engineCylinders: string;
  engineHP: string;
  plantCountry: string;
  trim: string;
  drivetrain: string;
  doors: string;
  engineConfiguration: string;
  engineDisplacementL: string;
  transmissionSpeeds: string;
  valveTrainDesign: string;
  plantCity: string;
  plantState: string;
  manufacturer: string;
  vehicleType: string;
  /** Only populated for electric and plug-in hybrid vehicles, when NHTSA has the data. */
  batteryKWh: string | null;
  /** vPIC electrification level, e.g. `BEV`, `PHEV`, `HEV`. `null` when not electrified or unknown. */
  electrificationLevel: string | null;
  engineKw: number;
  displacementCc: number;
  missingFields: string[];
  suggestions: Record<string, VinSuggestion[]>;
  source: string;
  confidence: VinConfidence;
}
