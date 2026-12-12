import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Express } from 'express';
import request from 'supertest';

import { VinCacheModel } from '../../src/modules/cars/infrastructure/models/vin-cache.model.js';
import type { VinDecodeResult } from '../../src/modules/cars/domain/value-objects/vin-decode-result.vo.js';
import {
  clearTestDatabase,
  connectTestDatabase,
  disconnectTestDatabase,
} from '../setup/integration.db.js';
import { buildTestApp, registerUser } from './helpers.js';

const BMW_VIN = '5UXWX7C5XBA111111';

/**
 * Every field a `VinDecodeResult` can carry, with a non-empty value so a
 * missing key in the response is unambiguous.
 */
const FULL_RESULT: VinDecodeResult = {
  vin: BMW_VIN,
  make: 'BMW',
  model: 'X3',
  year: 2011,
  fuelType: 'flex_fuel',
  fuelLabel: 'Flex Fuel',
  transmission: 'Automatic',
  bodyClass: 'Sport Utility Vehicle [SUV]/Multipurpose Vehicle [MPV]',
  engineCylinders: '6',
  engineHP: '300',
  plantCountry: 'GERMANY',
  trim: 'xDrive35i',
  drivetrain: 'AWD/All-Wheel Drive',
  doors: '4',
  engineConfiguration: '',
  engineDisplacementL: '3.0',
  transmissionSpeeds: '8',
  valveTrainDesign: 'Double Overhead Camshaft',
  plantCity: 'MUNICH',
  plantState: '',
  manufacturer: 'BMW MANUFACTURER CORPORATION / BMW NORTH AMERICA',
  vehicleType: 'MULTIPURPOSE PASSENGER VEHICLE (MPV)',
  batteryKWh: null,
  electrificationLevel: null,
  engineKw: 224,
  displacementCc: 2979,
  missingFields: [],
  suggestions: {},
  source: 'nhtsa',
  confidence: 'HIGH',
};

async function seedCachedDecode(vin: string, result: VinDecodeResult): Promise<void> {
  await VinCacheModel.create({
    _id: vin,
    vin,
    result: result as unknown as Record<string, unknown>,
    source: result.source,
  });
}

describe('POST /api/v1/cars/decode-vin', () => {
  let app: Express;

  beforeAll(async () => {
    await connectTestDatabase();
    app = buildTestApp();
  });

  beforeEach(async () => {
    await clearTestDatabase();
  });

  afterAll(async () => {
    await disconnectTestDatabase();
  });

  it('returns every decoded field the app requires', async () => {
    const user = await registerUser(app);
    await seedCachedDecode(BMW_VIN, FULL_RESULT);

    const response = await request(app)
      .post('/api/v1/cars/decode-vin')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({ vin: BMW_VIN });

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);

    const decoded = response.body.data.decoded;

    // These nine were previously dropped by the controller, which made every
    // successful decode fail to parse in the app.
    for (const field of [
      'doors',
      'engineConfiguration',
      'engineDisplacementL',
      'transmissionSpeeds',
      'valveTrainDesign',
      'plantCity',
      'plantState',
      'manufacturer',
      'vehicleType',
    ]) {
      expect(decoded, `missing field: ${field}`).toHaveProperty(field);
      expect(typeof decoded[field], `not a string: ${field}`).toBe('string');
    }

    expect(decoded).toMatchObject({
      make: 'BMW',
      model: 'X3',
      year: 2011,
      fuelType: 'flex_fuel',
      doors: '4',
      engineDisplacementL: '3.0',
      plantCity: 'MUNICH',
      manufacturer: 'BMW MANUFACTURER CORPORATION / BMW NORTH AMERICA',
    });
  });

  it('returns every non-nullable field the app hard-casts as a string', async () => {
    const user = await registerUser(app);
    await seedCachedDecode(BMW_VIN, FULL_RESULT);

    const response = await request(app)
      .post('/api/v1/cars/decode-vin')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({ vin: BMW_VIN });

    const decoded = response.body.data.decoded;

    // The Dart model declares these as non-nullable `String`, so each one has
    // to be present and a string. `batteryKWh` and `electrificationLevel` are
    // deliberately nullable and are not listed here.
    const requiredStrings = [
      'make',
      'model',
      'fuelType',
      'fuelLabel',
      'transmission',
      'bodyClass',
      'engineCylinders',
      'engineHP',
      'plantCountry',
      'trim',
      'drivetrain',
      'doors',
      'engineConfiguration',
      'engineDisplacementL',
      'transmissionSpeeds',
      'valveTrainDesign',
      'plantCity',
      'plantState',
      'manufacturer',
      'vehicleType',
    ];

    for (const field of requiredStrings) {
      expect(decoded, `missing field: ${field}`).toHaveProperty(field);
      expect(typeof decoded[field], `not a string: ${field}`).toBe('string');
    }

    expect(typeof decoded.year).toBe('number');
    expect(typeof decoded.engineKw).toBe('number');
    expect(typeof decoded.displacementCc).toBe('number');
  });

  it('carries the extended-only electric fields through to the response', async () => {
    const user = await registerUser(app);
    await seedCachedDecode(BMW_VIN, {
      ...FULL_RESULT,
      fuelType: 'electric',
      fuelLabel: 'Electric',
      batteryKWh: '75',
      electrificationLevel: 'BEV',
    });

    const response = await request(app)
      .post('/api/v1/cars/decode-vin')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({ vin: BMW_VIN });

    const decoded = response.body.data.decoded;

    expect(decoded.batteryKWh).toBe('75');
    expect(decoded.electrificationLevel).toBe('BEV');
    expect(decoded.engineKw).toBe(224);
    expect(decoded.displacementCc).toBe(2979);
  });

  it('rejects an unauthenticated request', async () => {
    const response = await request(app).post('/api/v1/cars/decode-vin').send({ vin: BMW_VIN });

    expect(response.status).toBe(401);
  });

  it('rejects a malformed VIN with a 422', async () => {
    const user = await registerUser(app);

    const response = await request(app)
      .post('/api/v1/cars/decode-vin')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({ vin: 'TOOSHORT' });

    expect(response.status).toBe(422);
    expect(response.body.success).toBe(false);
  });
});
