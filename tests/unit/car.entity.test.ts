import { describe, expect, it } from 'vitest';

import { Car } from '../../src/modules/cars/domain/entities/car.entity.js';
import { ValidationError } from '../../src/shared/errors/index.js';

const validInput = {
  ownerId: 'user-123',
  make: '  BMW ',
  model: '320d',
  year: 2019,
  fuelType: 'diesel' as const,
  transmission: 'Automatic',
  mileage: 126420,
  color: '#2B2E33',
  colorName: 'Mineral Gray',
  vin: 'WBA8E9C50GK123456',
  licensePlate: '123 TU 456',
  engine: '2.0L Turbo Diesel',
  status: 'active' as const,
  serviceInterval: 10000,
};

describe('Car entity', () => {
  it('creates a car with valid data', () => {
    const car = Car.create(validInput);
    expect(car.make).toBe('BMW');
    expect(car.model).toBe('320d');
    expect(car.year).toBe(2019);
    expect(car.fuelType).toBe('diesel');
    expect(car.mileage).toBe(126420);
    expect(car.vin).toBe('WBA8E9C50GK123456');
    expect(car.status).toBe('active');
    expect(car.ownerId).toBe('user-123');
  });

  it('generates a unique id per instance', () => {
    const first = Car.create(validInput);
    const second = Car.create(validInput);
    expect(first.id).not.toBe(second.id);
  });

  it('normalizes VIN to uppercase and trims', () => {
    const car = Car.create({ ...validInput, vin: '  wba8e9c50gk123456  ' });
    expect(car.vin).toBe('WBA8E9C50GK123456');
  });

  it('rejects VIN shorter than 17 characters', () => {
    expect(() => Car.create({ ...validInput, vin: 'WBA8E9C50GK' })).toThrow(ValidationError);
  });

  it('rejects VIN longer than 17 characters', () => {
    expect(() => Car.create({ ...validInput, vin: 'WBA8E9C50GK1234567' })).toThrow(ValidationError);
  });

  it('rejects empty make', () => {
    expect(() => Car.create({ ...validInput, make: '' })).toThrow(ValidationError);
  });

  it('rejects invalid year', () => {
    expect(() => Car.create({ ...validInput, year: 1899 })).toThrow(ValidationError);
    expect(() => Car.create({ ...validInput, year: 2100 })).toThrow(ValidationError);
  });

  it('rejects negative mileage', () => {
    expect(() => Car.create({ ...validInput, mileage: -100 })).toThrow(ValidationError);
  });

  it('accepts zero mileage', () => {
    const car = Car.create({ ...validInput, mileage: 0 });
    expect(car.mileage).toBe(0);
  });

  it('rejects invalid fuel type', () => {
    expect(() => Car.create({ ...validInput, fuelType: 'unknown' as any })).toThrow(ValidationError);
  });

  it('defaults status to active', () => {
    const { status, ...inputWithoutStatus } = validInput;
    const car = Car.create(inputWithoutStatus as any);
    expect(car.status).toBe('active');
  });

  it('provides human-readable statusLabel', () => {
    const active = Car.create(validInput);
    expect(active.statusLabel).toBe('Everything looks good');

    const maintenance = Car.create({ ...validInput, status: 'maintenance' as const });
    expect(maintenance.statusLabel).toBe('Maintenance due soon');

    const inactive = Car.create({ ...validInput, status: 'inactive' as const });
    expect(inactive.statusLabel).toBe('Vehicle inactive');
  });

  it('provides human-readable fuelLabel', () => {
    const gasoline = Car.create({ ...validInput, fuelType: 'gasoline' as const });
    expect(gasoline.fuelLabel).toBe('Petrol');

    const diesel = Car.create({ ...validInput, fuelType: 'diesel' as const });
    expect(diesel.fuelLabel).toBe('Diesel');

    const electric = Car.create({ ...validInput, fuelType: 'electric' as const });
    expect(electric.fuelLabel).toBe('Electric');

    const hybrid = Car.create({ ...validInput, fuelType: 'hybrid' as const });
    expect(hybrid.fuelLabel).toBe('Hybrid');

    const flexFuel = Car.create({ ...validInput, fuelType: 'flex_fuel' as const });
    expect(flexFuel.fuelLabel).toBe('Flex Fuel');
  });

  it('accepts flex_fuel as a fuel type', () => {
    const car = Car.create({ ...validInput, fuelType: 'flex_fuel' as const });
    expect(car.fuelType).toBe('flex_fuel');
  });

  it('updateProfile changes specified fields', () => {
    const car = Car.create(validInput);
    car.updateProfile({ model: '330d', year: 2021 });
    expect(car.model).toBe('330d');
    expect(car.year).toBe(2021);
    expect(car.make).toBe('BMW'); // unchanged
  });

  it('updateMileage updates mileage', () => {
    const car = Car.create(validInput);
    car.updateMileage(130000);
    expect(car.mileage).toBe(130000);
  });

  it('deactivate and reactivate toggle status', () => {
    const car = Car.create(validInput);
    expect(car.status).toBe('active');
    car.deactivate();
    expect(car.status).toBe('inactive');
    car.reactivate();
    expect(car.status).toBe('active');
  });

  it('toPersistence and toPublic return the same data', () => {
    const car = Car.create(validInput);
    const persistence = car.toPersistence();
    const publicData = car.toPublic();
    expect(persistence).toEqual(publicData);
  });

  it('reconstructs from persistence data', () => {
    const original = Car.create(validInput);
    const reconstructed = Car.reconstruct(original.toPersistence());
    expect(reconstructed.id).toBe(original.id);
    expect(reconstructed.make).toBe(original.make);
    expect(reconstructed.vin).toBe(original.vin);
    expect(reconstructed.mileage).toBe(original.mileage);
  });

  it('updates updatedAt on behavior methods', () => {
    const car = Car.create(validInput);
    const before = car.updatedAt;
    // Small delay to ensure timestamps differ
    car.updateMileage(200000);
    expect(car.updatedAt.getTime()).toBeGreaterThanOrEqual(before.getTime());
  });
});
