import { describe, expect, it } from 'vitest';

import { Maintenance } from '../../src/modules/cars/domain/entities/maintenance.entity.js';
import { ValidationError } from '../../src/shared/errors/index.js';

const validInput = {
  carId: 'car-abc123',
  ownerId: 'user-xyz789',
  type: 'repair' as const,
  title: 'Brake pad replacement',
  cost: 250,
  mileage: 45000,
  date: new Date('2026-06-15'),
  garage: 'Auto Tunis',
  category: 'Brakes',
  notes: 'Front brake pads replaced',
  parts: ['front-left-brake', 'front-right-brake'],
  nextServiceMileage: 55000,
};

describe('Maintenance entity', () => {
  it('creates a maintenance record with valid data', () => {
    const m = Maintenance.create(validInput);
    expect(m.carId).toBe('car-abc123');
    expect(m.ownerId).toBe('user-xyz789');
    expect(m.type).toBe('repair');
    expect(m.title).toBe('Brake pad replacement');
    expect(m.cost).toBe(250);
    expect(m.mileage).toBe(45000);
    expect(m.date).toEqual(new Date('2026-06-15'));
    expect(m.garage).toBe('Auto Tunis');
    expect(m.category).toBe('Brakes');
    expect(m.notes).toBe('Front brake pads replaced');
    expect(m.parts).toEqual(['front-left-brake', 'front-right-brake']);
    expect(m.nextServiceMileage).toBe(55000);
    expect(m.id).toBeDefined();
    expect(m.createdAt).toBeInstanceOf(Date);
    expect(m.updatedAt).toBeInstanceOf(Date);
  });

  it('generates a UUID id', () => {
    const m = Maintenance.create(validInput);
    expect(m.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    );
  });

  it('uses now as default date when not provided', () => {
    const before = Date.now();
    const m = Maintenance.create({ ...validInput, date: undefined });
    const after = Date.now();
    expect(m.date.getTime()).toBeGreaterThanOrEqual(before);
    expect(m.date.getTime()).toBeLessThanOrEqual(after);
  });

  it('defaults null fields when omitted', () => {
    const m = Maintenance.create({
      carId: 'car-1',
      ownerId: 'user-1',
      type: 'maintenance',
      title: 'Oil change',
      cost: 100,
    });
    expect(m.mileage).toBeNull();
    expect(m.garage).toBeNull();
    expect(m.category).toBeNull();
    expect(m.notes).toBeNull();
    expect(m.parts).toEqual([]);
    expect(m.nextServiceMileage).toBeNull();
  });

  it('trims whitespace from string fields', () => {
    const m = Maintenance.create({
      ...validInput,
      title: '  Oil change  ',
      garage: '  Auto Shop  ',
      category: '  Routine  ',
      notes: '  Quick service  ',
    });
    expect(m.title).toBe('Oil change');
    expect(m.garage).toBe('Auto Shop');
    expect(m.category).toBe('Routine');
    expect(m.notes).toBe('Quick service');
  });

  it('rejects empty title', () => {
    expect(() =>
      Maintenance.create({ ...validInput, title: '' }),
    ).toThrow(ValidationError);
  });

  it('rejects title exceeding 200 characters', () => {
    expect(() =>
      Maintenance.create({ ...validInput, title: 'x'.repeat(201) }),
    ).toThrow(ValidationError);
  });

  it('rejects negative cost', () => {
    expect(() =>
      Maintenance.create({ ...validInput, cost: -10 }),
    ).toThrow(ValidationError);
  });

  it('accepts zero cost', () => {
    const m = Maintenance.create({ ...validInput, cost: 0 });
    expect(m.cost).toBe(0);
  });

  it('rejects invalid maintenance type', () => {
    expect(() =>
      Maintenance.create({ ...validInput, type: 'invalid' as any }),
    ).toThrow(ValidationError);
  });

  it('accepts all valid maintenance types', () => {
    const types = [
      'maintenance', 'repair', 'paint', 'accident', 'fuel',
      'document', 'inspection', 'modification', 'tires', 'battery', 'electrical',
    ] as const;
    for (const type of types) {
      const m = Maintenance.create({ ...validInput, type });
      expect(m.type).toBe(type);
    }
  });

  it('reconstructs from persistence data', () => {
    const now = new Date();
    const m = Maintenance.reconstruct({
      id: 'test-id-123',
      carId: 'car-1',
      ownerId: 'user-1',
      type: 'repair',
      title: 'Test',
      cost: 100,
      mileage: 50000,
      date: now,
      garage: 'Shop',
      category: 'Cat',
      notes: 'Note',
      parts: ['engine'],
      nextServiceMileage: 60000,
      createdAt: now,
      updatedAt: now,
    });
    expect(m.id).toBe('test-id-123');
    expect(m.carId).toBe('car-1');
    expect(m.parts).toEqual(['engine']);
  });

  it('updateProfile updates specified fields', () => {
    const m = Maintenance.create(validInput);
    const before = m.updatedAt;

    m.updateProfile({
      title: 'Front brake pads + rotors',
      cost: 400,
      parts: ['front-left-brake', 'front-right-brake', 'front-left-suspension'],
    });

    expect(m.title).toBe('Front brake pads + rotors');
    expect(m.cost).toBe(400);
    expect(m.parts).toEqual(['front-left-brake', 'front-right-brake', 'front-left-suspension']);
    expect(m.updatedAt.getTime()).toBeGreaterThanOrEqual(before.getTime());
  });

  it('updateProfile does not modify unspecified fields', () => {
    const m = Maintenance.create(validInput);
    m.updateProfile({ cost: 500 });
    expect(m.type).toBe('repair');
    expect(m.title).toBe('Brake pad replacement');
    expect(m.garage).toBe('Auto Tunis');
  });

  it('updateProfile rejects invalid type', () => {
    const m = Maintenance.create(validInput);
    expect(() => m.updateProfile({ type: 'nope' as any })).toThrow(ValidationError);
  });

  it('updateProfile rejects empty title', () => {
    const m = Maintenance.create(validInput);
    expect(() => m.updateProfile({ title: '' })).toThrow(ValidationError);
  });

  it('updateProfile rejects negative cost', () => {
    const m = Maintenance.create(validInput);
    expect(() => m.updateProfile({ cost: -1 })).toThrow(ValidationError);
  });

  it('toPersistence returns all fields', () => {
    const m = Maintenance.create(validInput);
    const data = m.toPersistence();
    expect(data.id).toBeDefined();
    expect(data.carId).toBe('car-abc123');
    expect(data.ownerId).toBe('user-xyz789');
    expect(data.type).toBe('repair');
    expect(data.title).toBe('Brake pad replacement');
    expect(data.parts).toEqual(['front-left-brake', 'front-right-brake']);
    expect(data.createdAt).toBeInstanceOf(Date);
    expect(data.updatedAt).toBeInstanceOf(Date);
  });

  it('toPublic serializes dates as ISO strings', () => {
    const m = Maintenance.create(validInput);
    const data = m.toPublic();
    expect(typeof data.date).toBe('string');
    expect(typeof data.createdAt).toBe('string');
    expect(typeof data.updatedAt).toBe('string');
    expect(() => new Date(data.date)).not.toThrow();
  });

  it('parts getter returns a copy', () => {
    const m = Maintenance.create(validInput);
    const parts1 = m.parts;
    const parts2 = m.parts;
    expect(parts1).toEqual(parts2);
    expect(parts1).not.toBe(parts2);
  });
});
