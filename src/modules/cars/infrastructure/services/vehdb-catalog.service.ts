const TIMEOUT_MS = 10_000;
const MAX_RETRIES = 1;

export interface VehicleSpec {
  uuid: string;
  make: string;
  model: string;
  year: number;
  trim: string;
  body: string;
  driveType: string;
  fuelType: string;
  engineCylinders: number | null;
  engineCc: number | null;
  numDoors: number | null;
  transmission: string;
  epaClass: string;
  mpgCity: number | null;
  mpgHighway: number | null;
  mpgCombined: number | null;
}

interface VehdbCarRecord {
  uuid: string;
  make: string;
  model: string;
  year: number;
  trim?: string;
  body?: string;
  drive_type?: string;
  fuel_type_name?: string;
  engine_cylinders?: number | null;
  engine_cc?: number | null;
  num_doors?: number | null;
  transmission?: string;
  epa_class?: string;
  mpg_city?: number | null;
  mpg_highway?: number | null;
  mpg_combined?: number | null;
}

interface VehdbListResponse {
  data: VehdbCarRecord[];
  meta: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
  };
}

interface VehdbSingleResponse extends VehdbCarRecord {}

export class VehdbCatalogService {
  constructor(
    private readonly apiKey: string,
    private readonly baseUrl: string = 'https://api.vehdb.com/v1',
  ) {}

  isAvailable(): boolean {
    return Boolean(this.apiKey);
  }

  async searchVehicles(params: {
    make: string;
    model?: string;
    year?: number;
  }): Promise<VehicleSpec[]> {
    if (!this.isAvailable()) return [];

    const searchParams = new URLSearchParams();
    searchParams.set('make', params.make);
    if (params.model) searchParams.set('model', params.model);
    if (params.year) searchParams.set('year', String(params.year));
    searchParams.set('per_page', '25');

    const url = `${this.baseUrl}/cars?${searchParams.toString()}`;
    const data = await this.fetchWithRetry<VehdbListResponse>(url);
    if (!data) return [];

    return data.data.map(mapToVehicleSpec);
  }

  async getVehicleByUuid(uuid: string): Promise<VehicleSpec | null> {
    if (!this.isAvailable()) return null;

    const url = `${this.baseUrl}/cars/${encodeURIComponent(uuid)}`;
    const data = await this.fetchWithRetry<VehdbSingleResponse>(url);
    if (!data) return null;

    return mapToVehicleSpec(data);
  }

  private async fetchWithRetry<T>(url: string): Promise<T | null> {
    for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
      try {
        const response = await fetch(url, {
          headers: {
            Authorization: `Bearer ${this.apiKey}`,
            Accept: 'application/json',
          },
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });

        if (!response.ok) {
          if (attempt < MAX_RETRIES) continue;
          return null;
        }

        return (await response.json()) as T;
      } catch {
        if (attempt < MAX_RETRIES) continue;
        return null;
      }
    }
    return null;
  }
}

function mapToVehicleSpec(r: VehdbCarRecord): VehicleSpec {
  return {
    uuid: r.uuid,
    make: r.make,
    model: r.model,
    year: r.year,
    trim: r.trim ?? '',
    body: r.body ?? '',
    driveType: r.drive_type ?? '',
    fuelType: r.fuel_type_name ?? '',
    engineCylinders: r.engine_cylinders ?? null,
    engineCc: r.engine_cc ?? null,
    numDoors: r.num_doors ?? null,
    transmission: r.transmission ?? '',
    epaClass: r.epa_class ?? '',
    mpgCity: r.mpg_city ?? null,
    mpgHighway: r.mpg_highway ?? null,
    mpgCombined: r.mpg_combined ?? null,
  };
}
