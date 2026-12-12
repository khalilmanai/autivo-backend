import { describe, it, expect, vi, beforeEach } from 'vitest';
import { DecodeVinUseCase } from '../../src/modules/cars/application/use-cases/decode-vin.use-case.js';
import type { VinService } from '../../src/modules/cars/infrastructure/services/vin-service.js';
import type { VinDecodeResult } from '../../src/modules/cars/domain/value-objects/vin-decode-result.vo.js';
import { AppError } from '../../src/shared/errors/app-error.js';

function makeMockVinService(result?: VinDecodeResult): VinService {
  return {
    decode: vi.fn().mockResolvedValue(
      result ?? {
        vin: 'WBA8E9C50GK123456',
        make: 'BMW',
        model: '328i',
        year: 2016,
        fuelType: 'gasoline',
        fuelLabel: 'Gasoline',
        transmission: 'Automatic',
        bodyClass: 'Sedan/Saloon',
        engineCylinders: '4',
        engineHP: '241',
        plantCountry: 'GERMANY',
        trim: '',
        drivetrain: '',
        doors: '4',
        engineConfiguration: '',
        engineDisplacementL: '3.0',
        transmissionSpeeds: '',
        valveTrainDesign: '',
        plantCity: 'MUNICH',
        plantState: '',
        manufacturer: 'BMW MANUFACTURER CORPORATION / BMW NORTH AMERICA',
        vehicleType: 'MULTIPURPOSE PASSENGER VEHICLE (MPV)',
        batteryKWh: null,
        electrificationLevel: null,
        engineKw: 211,
        displacementCc: 2979,
        missingFields: [],
        suggestions: {},
        source: 'nhtsa',
        confidence: 'HIGH',
      },
    ),
  } as unknown as VinService;
}

describe('DecodeVinUseCase', () => {
  let vinService: VinService;
  let useCase: DecodeVinUseCase;

  beforeEach(() => {
    vinService = makeMockVinService();
    useCase = new DecodeVinUseCase(vinService);
  });

  it('decodes a valid 17-character VIN', async () => {
    const result = await useCase.execute('WBA8E9C50GK123456');
    expect(result.make).toBe('BMW');
    expect(result.model).toBe('328i');
    expect(result.year).toBe(2016);
    expect(vinService.decode).toHaveBeenCalledWith('WBA8E9C50GK123456');
  });

  it('normalizes VIN to uppercase and trims', async () => {
    await useCase.execute('  wba8e9c50gk123456  ');
    expect(vinService.decode).toHaveBeenCalledWith('WBA8E9C50GK123456');
  });

  it('rejects VIN shorter than 17 characters', async () => {
    await expect(useCase.execute('WBA8E9C50GK1234')).rejects.toThrow(AppError);
    await expect(useCase.execute('WBA8E9C50GK1234')).rejects.toMatchObject({
      code: 'INVALID_VIN_FORMAT',
      statusCode: 422,
    });
  });

  it('rejects VIN longer than 17 characters', async () => {
    await expect(useCase.execute('WBA8E9C50GK1234567')).rejects.toThrow(AppError);
  });

  it('rejects VIN containing I', async () => {
    await expect(useCase.execute('WBA8E9C50GK12I456')).rejects.toThrow(AppError);
    await expect(useCase.execute('WBA8E9C50GK12I456')).rejects.toMatchObject({
      code: 'INVALID_VIN_FORMAT',
    });
  });

  it('rejects VIN containing O', async () => {
    await expect(useCase.execute('WBA8E9C50GK12O456')).rejects.toThrow(AppError);
  });

  it('rejects VIN containing Q', async () => {
    await expect(useCase.execute('WBA8E9C50GK12Q456')).rejects.toThrow(AppError);
  });

  it('rejects VIN with special characters', async () => {
    await expect(useCase.execute('WBA8E9C50GK12345@')).rejects.toThrow(AppError);
  });

  it('allows numbers in VIN', async () => {
    const result = await useCase.execute('1HGBH41JXMN109186');
    expect(result).toBeDefined();
  });

  it('propagates vin service errors', async () => {
    const failingService = {
      decode: vi.fn().mockRejectedValue(new AppError('VIN not found', 404, 'VIN_NOT_FOUND')),
    } as unknown as VinService;
    const failingUseCase = new DecodeVinUseCase(failingService);

    await expect(failingUseCase.execute('WBA8E9C50GK123456')).rejects.toThrow(AppError);
    await expect(failingUseCase.execute('WBA8E9C50GK123456')).rejects.toMatchObject({
      code: 'VIN_NOT_FOUND',
    });
  });
});
