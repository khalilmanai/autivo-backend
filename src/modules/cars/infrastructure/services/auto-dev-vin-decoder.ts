import type { VinProvider } from '../../domain/services/vin-provider.interface.js';
import type { VinDecodeResult } from '../../domain/value-objects/vin-decode-result.vo.js';

const FUEL_MAP: Record<string, VinDecodeResult['fuelType']> = {
  gasoline: 'gasoline',
  petrol: 'gasoline',
  diesel: 'diesel',
  electric: 'electric',
  'flex fuel': 'flex_fuel',
  e85: 'flex_fuel',
  hybrid: 'hybrid',
  'plug-in hybrid': 'hybrid',
};

interface AutoDevVehicle {
  make?: string;
  model?: string;
  year?: number;
  trim?: string;
  bodyType?: string;
  style?: string;
  drivetrain?: string;
  fuelType?: string;
  engine?: {
    name?: string;
    displacementCc?: number;
    cylinders?: number;
    powerHp?: number;
    torqueNm?: number;
  };
  transmission?: {
    name?: string;
    type?: string;
    gears?: number;
  };
}

interface AutoDevResponse {
  success?: boolean;
  vehicle?: AutoDevVehicle;
  error?: string;
}

export class AutoDevVinDecoder implements VinProvider {
  readonly name = 'auto.dev';

  constructor(
    private readonly apiKey: string,
    private readonly baseUrl: string = 'https://api.auto.dev',
  ) {}

  isAvailable(): boolean {
    return Boolean(this.apiKey);
  }

  async decode(vin: string): Promise<VinDecodeResult | null> {
    if (!this.isAvailable()) return null;

    const url = `${this.baseUrl}/vin/${encodeURIComponent(vin)}`;

    let response: Response;
    try {
      response = await fetch(url, {
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(10_000),
      });
    } catch {
      return null;
    }

    if (!response.ok) {
      return null;
    }

    let data: AutoDevResponse;
    try {
      data = (await response.json()) as AutoDevResponse;
    } catch {
      return null;
    }

    const v = data.vehicle;
    if (!v?.make || !v?.model || !v?.year) {
      return null;
    }

    const fuelRaw = (v.fuelType ?? '').toLowerCase();
    const fuelType = FUEL_MAP[fuelRaw] ?? 'gasoline';

    const missingFields: string[] = [];
    const suggestions: Record<string, { name: string; detail?: string }[]> = {};

    if (!v.engine) {
      missingFields.push('engine');
    }
    if (!v.transmission) {
      missingFields.push('transmission');
    }

    return {
      vin,
      make: v.make,
      model: v.model,
      year: v.year,
      fuelType,
      fuelLabel: v.fuelType || 'Unknown',
      transmission: v.transmission?.name || v.transmission?.type || 'Unknown',
      bodyClass: v.bodyType || v.style || 'Unknown',
      engineCylinders: v.engine?.cylinders?.toString() || '',
      engineHP: v.engine?.powerHp?.toString() || '',
      plantCountry: '',
      trim: v.trim || '',
      drivetrain: v.drivetrain || '',
      doors: '',
      engineConfiguration: '',
      engineDisplacementL: v.engine?.displacementCc ? (v.engine.displacementCc / 1000).toFixed(1) : '',
      transmissionSpeeds: v.transmission?.gears?.toString() || '',
      valveTrainDesign: '',
      plantCity: '',
      plantState: '',
      manufacturer: '',
      vehicleType: '',
      batteryKWh: null,
      electrificationLevel: null,
      engineKw: 0,
      displacementCc: v.engine?.displacementCc ?? 0,
      missingFields,
      suggestions,
      source: 'auto.dev',
      confidence: missingFields.length === 0 ? 'HIGH' : 'MEDIUM',
    };
  }
}
