import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { NhtsaVinDecoder } from '../../src/modules/cars/infrastructure/services/nhtsa-vin-decoder.js';

/**
 * A trimmed but structurally faithful copy of a real vPIC
 * `DecodeVinValuesExtended` response for a 2011 BMW X3 sDrive30i.
 */
const BMW_X3 = {
  Count: 1,
  Results: [
    {
      Make: 'BMW',
      Model: 'X3',
      ModelYear: '2011',
      Trim: 'xDrive35i',
      FuelTypePrimary: 'Gasoline',
      FuelTypeSecondary: '',
      TransmissionStyle: 'Automatic',
      TransmissionSpeeds: '8',
      BodyClass: 'Sport Utility Vehicle [SUV]/Multipurpose Vehicle [MPV]',
      DriveType: 'AWD/All-Wheel Drive',
      EngineCylinders: '6',
      EngineHP: '300',
      EngineKW: '224',
      EngineConfiguration: '',
      DisplacementL: '3.0',
      DisplacementCC: '2979.1682352',
      ValveTrainDesign: 'Double Overhead Camshaft',
      Doors: '4',
      PlantCountry: 'GERMANY',
      PlantCity: 'MUNICH',
      PlantState: '',
      Manufacturer: 'BMW MANUFACTURER CORPORATION / BMW NORTH AMERICA',
      VehicleType: 'MULTIPURPOSE PASSENGER VEHICLE (MPV)',
      BatteryKWh: '',
      ElectrificationLevel: '',
      ErrorCode: '0',
    },
  ],
};

/** vPIC reports flex-fuel cars as gasoline primary with a flex secondary. */
const FLEX_FUEL_TRUCK = {
  Count: 1,
  Results: [
    {
      ...BMW_X3.Results[0],
      Make: 'Chevrolet',
      Model: 'Silverado 1500',
      Trim: 'LT',
      FuelTypePrimary: 'Gasoline',
      FuelTypeSecondary: 'Flex Fuel',
      BatteryKWh: '',
      ElectrificationLevel: '',
      ErrorCode: '0',
    },
  ],
};

const ELECTRIC_SEDAN = {
  Count: 1,
  Results: [
    {
      ...BMW_X3.Results[0],
      Make: 'Tesla',
      Model: 'Model 3',
      ModelYear: '2022',
      Trim: 'Long Range',
      FuelTypePrimary: 'Electric',
      FuelTypeSecondary: '',
      EngineCylinders: '0',
      EngineHP: '0',
      EngineKW: '',
      DisplacementL: '',
      DisplacementCC: '',
      BatteryKWh: '75',
      ElectrificationLevel: 'BEV',
      ErrorCode: '0',
    },
  ],
};

/** vPIC returns `Not Applicable` for variables a vehicle does not have. */
const SPARSE = {
  Count: 1,
  Results: [
    {
      ...BMW_X3.Results[0],
      Doors: '0',
      EngineHP: '0',
      TransmissionStyle: 'Not Applicable',
      DisplacementCC: 'Not Applicable',
      PlantState: 'Not Available',
      ErrorCode: '0',
    },
  ],
};

const UNDECODABLE = {
  Count: 1,
  Results: [{ ...BMW_X3.Results[0], Make: '', Model: '', ModelYear: '', ErrorCode: '1,14' }],
};

function respondWith(payload: unknown): void {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({
      ok: true,
      json: async () => payload,
    }),
  );
}

describe('NhtsaVinDecoder', () => {
  const decoder = new NhtsaVinDecoder();

  beforeEach(() => {
    respondWith(BMW_X3);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('requests the extended flat-format endpoint', async () => {
    await decoder.decode('5UXWX7C5XBA111111');

    const url = (globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls[0][0] as string;
    expect(url).toContain('/DecodeVinValuesExtended/');
    expect(url).toContain('format=json');
  });

  it('populates every field of the decode result', async () => {
    const result = await decoder.decode('5UXWX7C5XBA111111');

    expect(result).not.toBeNull();
    expect(result).toMatchObject({
      make: 'BMW',
      model: 'X3',
      year: 2011,
      trim: 'xDrive35i',
      doors: '4',
      engineConfiguration: '',
      engineDisplacementL: '3.0',
      transmissionSpeeds: '8',
      valveTrainDesign: 'Double Overhead Camshaft',
      plantCity: 'MUNICH',
      plantState: '',
      manufacturer: 'BMW MANUFACTURER CORPORATION / BMW NORTH AMERICA',
      vehicleType: 'MULTIPURPOSE PASSENGER VEHICLE (MPV)',
      source: 'nhtsa',
    });
  });

  it('converts missing values to empty strings, never null', async () => {
    const result = await decoder.decode('5UXWX7C5XBA111111');

    // Flutter hard-casts these as non-nullable String, so `''` is required.
    expect(result?.engineConfiguration).toBe('');
    expect(result?.plantState).toBe('');
    expect(result?.batteryKWh).toBeNull();
    expect(result?.electrificationLevel).toBeNull();
  });

  it('treats a strong HEV as hybrid, not battery-electric', async () => {
    // vPIC reports a conventional hybrid such as a Prius with
    // FuelTypePrimary "Electric" and ElectrificationLevel "Strong HEV".
    respondWith({
      Count: 1,
      Results: [
        {
          ...BMW_X3.Results[0],
          Make: 'Toyota',
          Model: 'Prius',
          ModelYear: '2010',
          FuelTypePrimary: 'Electric',
          FuelTypeSecondary: '',
          ElectrificationLevel: 'Strong HEV (Hybrid Electric Vehicle)',
          EngineCylinders: '0',
          EngineHP: '0',
        },
      ],
    });

    const result = await decoder.decode('JTDKN3DU5A0000000');

    expect(result?.fuelType).toBe('hybrid');
  });

  it('reads the extended-only electric fields', async () => {
    respondWith(ELECTRIC_SEDAN);

    const result = await decoder.decode('5YJ3E1EA7KF000000');

    expect(result).toMatchObject({
      fuelType: 'electric',
      batteryKWh: '75',
      electrificationLevel: 'BEV',
      engineKw: 0,
      displacementCc: 0,
    });
  });

  it('parses the extended-only numeric fields', async () => {
    const result = await decoder.decode('5UXWX7C5XBA111111');

    expect(result?.engineKw).toBe(224);
    expect(result?.displacementCc).toBeCloseTo(2979.17, 1);
  });

  it('maps a flex-fuel secondary to flex_fuel, not hybrid', async () => {
    respondWith(FLEX_FUEL_TRUCK);

    const result = await decoder.decode('3GCUYDED0MG000000');

    expect(result?.fuelType).toBe('flex_fuel');
    expect(result?.fuelLabel).toBe('flex fuel');
  });

  it('keeps a gasoline primary as gasoline when there is no flex secondary', async () => {
    const result = await decoder.decode('5UXWX7C5XBA111111');

    expect(result?.fuelType).toBe('gasoline');
  });

  it('normalizes placeholder values from vPIC to empty strings', async () => {
    respondWith(SPARSE);

    const result = await decoder.decode('5UXWX7C5XBA111111');

    expect(result?.doors).toBe('');
    expect(result?.plantState).toBe('');
    expect(result?.displacementCc).toBe(0);
    expect(result?.missingFields).toEqual(
      expect.arrayContaining(['engine', 'transmission', 'doors']),
    );
  });

  it('returns null when NHTSA cannot identify the vehicle', async () => {
    respondWith(UNDECODABLE);

    await expect(decoder.decode('00000000000000000')).resolves.toBeNull();
  });

  it('returns null on an empty result set', async () => {
    respondWith({ Count: 0, Results: [] });

    await expect(decoder.decode('5UXWX7C5XBA111111')).resolves.toBeNull();
  });

  it('returns null instead of throwing when the request fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network down')));

    await expect(decoder.decode('5UXWX7C5XBA111111')).resolves.toBeNull();
  });

  it('returns null on a non-OK response', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: false, status: 503 }),
    );

    await expect(decoder.decode('5UXWX7C5XBA111111')).resolves.toBeNull();
  });

  it('is always available', () => {
    expect(decoder.isAvailable()).toBe(true);
  });
});
