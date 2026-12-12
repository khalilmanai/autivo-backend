import type { VinProvider } from '../../domain/services/vin-provider.interface.js';
import type { VinDecodeResult } from '../../domain/value-objects/vin-decode-result.vo.js';
import { normalizeNhtsaField, normalizeNhtsaNumber } from './nhtsa-normalizer.js';

const NHTSA_BASE_URL = 'https://vpic.nhtsa.dot.gov/api/vehicles';
const FUEL_MAP: Record<string, VinDecodeResult['fuelType']> = {
  gasoline: 'gasoline',
  diesel: 'diesel',
  electric: 'electric',
  'flex fuel': 'flex_fuel',
  e85: 'flex_fuel',
  hybrid: 'hybrid',
  'plug-in hybrid': 'hybrid',
};

interface NhtsaResult {
  Make: string;
  Model: string;
  ModelYear: string;
  FuelTypePrimary: string;
  FuelTypeSecondary: string;
  TransmissionStyle: string;
  BodyClass: string;
  EngineCylinders: string;
  EngineHP: string;
  PlantCountry: string;
  ErrorCode: string;
  Trim: string;
  DriveType: string;
  Doors: string;
  EngineConfiguration: string;
  DisplacementL: string;
  TransmissionSpeeds: string;
  ValveTrainDesign: string;
  PlantCity: string;
  PlantState: string;
  Manufacturer: string;
  VehicleType: string;
  BatteryKWh: string;
  ElectrificationLevel: string;
  EngineKW: string;
  DisplacementCC: string;
}

interface NhtsaResponse {
  Count: number;
  Results: NhtsaResult[];
}

export class NhtsaVinDecoder implements VinProvider {
  readonly name = 'nhtsa';

  isAvailable(): boolean {
    return true;
  }

  async decode(vin: string): Promise<VinDecodeResult | null> {
    const url = `${NHTSA_BASE_URL}/DecodeVinValuesExtended/${vin}?format=json`;

    let response: Response;
    try {
      response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
    } catch {
      return null;
    }

    if (!response.ok) {
      return null;
    }

    const data = (await response.json()) as NhtsaResponse;

    if (!data.Results || data.Results.length === 0) {
      return null;
    }

    const r = data.Results[0];

    const errorCodes = (r.ErrorCode ?? '')
      .split(',')
      .map((c) => c.trim())
      .filter(Boolean);

    const fatalErrors = errorCodes.filter((c) => c !== '0' && c !== '1' && c !== '5');
    if (fatalErrors.length > 0 && !r.Make) {
      return null;
    }

    if (!r.Make || !r.Model || !r.ModelYear) {
      return null;
    }

    const fuelPrimary = (r.FuelTypePrimary ?? '').toLowerCase();
    const fuelSecondary = (r.FuelTypeSecondary ?? '').toLowerCase();
    const electrification = normalizeNhtsaField(r.ElectrificationLevel);

    // vPIC commonly reports a flex-fuel vehicle as primary "Gasoline" with
    // "Flex Fuel" as secondary, so the secondary has to be checked first or
    // these cars get mislabeled as plain gasoline.
    let fuelType = FUEL_MAP[fuelSecondary];
    if (!fuelType) {
      fuelType = FUEL_MAP[fuelPrimary] ?? 'gasoline';
    }

    // vPIC reports a conventional hybrid (a Prius, for example) as primary
    // "Electric", which would label it battery-electric. Its electrification
    // level is the authoritative signal: "BEV" is a real EV, anything HEV or
    // PHEV is a hybrid.
    if (electrification) {
      const level = electrification.toLowerCase();
      if (level.includes('bev') && !level.includes('hev')) {
        fuelType = 'electric';
      } else if (level.includes('hev') || level.includes('hybrid') || level.includes('phev')) {
        fuelType = 'hybrid';
      }
    }

    const fuelLabelSource =
      fuelType === FUEL_MAP['flex fuel'] ? fuelSecondary : fuelPrimary;

    const missingFields: string[] = [];
    const suggestions: Record<string, { name: string; detail?: string }[]> = {};

    if (!r.EngineHP || r.EngineHP === '0') {
      missingFields.push('engine');
    }
    if (!r.TransmissionStyle || r.TransmissionStyle === 'Not Applicable') {
      missingFields.push('transmission');
    }
    if (!r.Doors || r.Doors === '0') {
      missingFields.push('doors');
    }

    return {
      vin,
      make: r.Make,
      model: r.Model,
      year: Number(r.ModelYear),
      fuelType,
      fuelLabel: normalizeNhtsaField(fuelLabelSource) ?? 'Unknown',
      transmission: normalizeNhtsaField(r.TransmissionStyle) ?? 'Unknown',
      bodyClass: normalizeNhtsaField(r.BodyClass) ?? 'Unknown',
      engineCylinders: normalizeNhtsaField(r.EngineCylinders) ?? '',
      engineHP: normalizeNhtsaField(r.EngineHP) ?? '',
      plantCountry: normalizeNhtsaField(r.PlantCountry) ?? '',
      trim: normalizeNhtsaField(r.Trim) ?? '',
      drivetrain: normalizeNhtsaField(r.DriveType) ?? '',
      doors: normalizeNhtsaField(r.Doors) ?? '',
      engineConfiguration: normalizeNhtsaField(r.EngineConfiguration) ?? '',
      engineDisplacementL: normalizeNhtsaField(r.DisplacementL) ?? '',
      transmissionSpeeds: normalizeNhtsaField(r.TransmissionSpeeds) ?? '',
      valveTrainDesign: normalizeNhtsaField(r.ValveTrainDesign) ?? '',
      plantCity: normalizeNhtsaField(r.PlantCity) ?? '',
      plantState: normalizeNhtsaField(r.PlantState) ?? '',
      manufacturer: normalizeNhtsaField(r.Manufacturer) ?? '',
      vehicleType: normalizeNhtsaField(r.VehicleType) ?? '',
      batteryKWh: normalizeNhtsaField(r.BatteryKWh),
      electrificationLevel: electrification,
      engineKw: normalizeNhtsaNumber(r.EngineKW) ?? 0,
      displacementCc: normalizeNhtsaNumber(r.DisplacementCC) ?? 0,
      missingFields,
      suggestions,
      source: 'nhtsa',
      confidence: missingFields.length === 0 ? 'HIGH' : 'MEDIUM',
    };
  }
}
