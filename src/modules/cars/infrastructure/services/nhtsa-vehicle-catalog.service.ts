const NHTSA_BASE_URL = 'https://vpic.nhtsa.dot.gov/api/vehicles';
const TIMEOUT_MS = 10_000;
const MAX_RETRIES = 1;

/** The NHTSA catalog is effectively static; cache aggressively in-process. */
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const makeCache: Map<string, { data: string[]; timestamp: number }> = new Map();

function isStale(timestamp: number): boolean {
  return Date.now() - timestamp > CACHE_TTL_MS;
}

function normalizeMakeName(name: string): string {
  return name.trim().toUpperCase();
}

export class NhtsaVehicleCatalogService {
  isAvailable(): boolean {
    return true;
  }

  async getMakes(): Promise<string[]> {
    const cached = makeCache.get('makes');
    if (cached && !isStale(cached.timestamp)) {
      return cached.data;
    }

    const url = `${NHTSA_BASE_URL}/GetMakesForVehicleType/car?format=json`;

    const data = await this.fetchWithRetry<NhtsaMakeResult>(url);
    if (data) {
      const makes = data
        .map((r) => normalizeMakeName(r.MakeName))
        .filter((m) => m.length > 0)
        .sort();

      makeCache.set('makes', { data: makes, timestamp: Date.now() });
      return makes;
    }

    // Fallback to DB-stored makes when the external API is unavailable.
    return [];
  }

  async getModelsByMake(makeName: string): Promise<string[]> {
    const normalized = normalizeMakeName(makeName);
    const cached = makeCache.get(normalized);
    if (cached && !isStale(cached.timestamp)) {
      return cached.data;
    }

    const encoded = encodeURIComponent(makeName);
    const url = `${NHTSA_BASE_URL}/GetModelsForMake/${encoded}?format=json`;

    const data = await this.fetchWithRetry<NhtsaModelResult>(url);
    if (data) {
      const models = data
        .map((r) => normalizeMakeName(r.Make_Name) + '-' + r.Model_Name)
        .filter((m) => m.length > 0)
        .sort();

      makeCache.set(normalized, { data: models, timestamp: Date.now() });
      return models;
    }

    // Fallback to DB-stored models.
    return [];
  }

  private async fetchWithRetry<T>(url: string): Promise<T[] | null> {
    for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
      try {
        const response = await fetch(url, {
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });

        if (!response.ok) {
          if (attempt < MAX_RETRIES) continue;
          return null;
        }

        const json = (await response.json()) as NhtsaResponse<T>;
        return json.Results ?? [];
      } catch {
        if (attempt < MAX_RETRIES) continue;
        return null;
      }
    }
    return null;
  }
}

interface NhtsaMakeResult {
  MakeId: number;
  MakeName: string;
  VehicleTypeId: number;
  VehicleTypeName: string;
}

interface NhtsaModelResult {
  Make_ID: number;
  Make_Name: string;
  Model_ID: number;
  Model_Name: string;
}

interface NhtsaResponse<T> {
  Count: number;
  Message: string;
  SearchCriteria: string;
  Results: T[];
}