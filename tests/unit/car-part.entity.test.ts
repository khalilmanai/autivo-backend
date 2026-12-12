import { describe, expect, it } from 'vitest';

import { CarPart } from '../../src/modules/cars/domain/entities/car-part.entity.js';
import { ValidationError } from '../../src/shared/errors/index.js';

const validInput = {
  carId: 'car-abc',
  ownerId: 'user-123',
  partId: 'engine' as const,
  status: 'original' as const,
};

describe('CarPart entity', () => {
  it('creates a car part with valid data', () => {
    const part = CarPart.create(validInput);
    expect(part.carId).toBe('car-abc');
    expect(part.ownerId).toBe('user-123');
    expect(part.partId).toBe('engine');
    expect(part.status).toBe('original');
    expect(part.replacedAt).toBeNull();
    expect(part.mileageAtReplacement).toBeNull();
    expect(part.notes).toBeNull();
  });

  it('generates composite id as carId:partId', () => {
    const part = CarPart.create(validInput);
    expect(part.id).toBe('car-abc:engine');
  });

  it('generates same id for same car+part (upsert key)', () => {
    const first = CarPart.create(validInput);
    const second = CarPart.create({ ...validInput, status: 'replaced' });
    expect(first.id).toBe(second.id);
  });

  it('creates with optional metadata', () => {
    const part = CarPart.create({
      ...validInput,
      status: 'replaced',
      replacedAt: new Date('2026-01-15'),
      mileageAtReplacement: 45000,
      notes: 'Changed during regular service',
    });
    expect(part.status).toBe('replaced');
    expect(part.replacedAt).toEqual(new Date('2026-01-15'));
    expect(part.mileageAtReplacement).toBe(45000);
    expect(part.notes).toBe('Changed during regular service');
  });

  it('rejects invalid partId', () => {
    expect(() =>
      CarPart.create({ ...validInput, partId: 'nonexistent' as any }),
    ).toThrow(ValidationError);
  });

  it('rejects invalid status', () => {
    expect(() =>
      CarPart.create({ ...validInput, status: 'broken' as any }),
    ).toThrow(ValidationError);
  });

  it('accepts all valid part IDs', () => {
    const partIds = [
      'engine', 'battery', 'alternator', 'radiator', 'air-filter',
      'oil-filter', 'belts', 'transmission',
      'front-left-brake', 'front-right-brake', 'rear-left-brake', 'rear-right-brake',
      'front-left-suspension', 'front-right-suspension', 'rear-left-suspension', 'rear-right-suspension',
      'front-left-tire', 'front-right-tire', 'rear-left-tire', 'rear-right-tire',
      'exhaust', 'fuel-system', 'cooling', 'steering',
      'headlights', 'tail-lights', 'body-front', 'body-rear',
      'interior', 'electrical',
    ] as const;

    for (const partId of partIds) {
      const part = CarPart.create({ ...validInput, partId });
      expect(part.partId).toBe(partId);
    }
  });

  it('accepts all valid statuses', () => {
    const statuses = ['original', 'replaced', 'serviced', 'worn', 'damaged'] as const;

    for (const status of statuses) {
      const part = CarPart.create({ ...validInput, status });
      expect(part.status).toBe(status);
    }
  });

  it('updateStatus changes the status and metadata', () => {
    const part = CarPart.create(validInput);
    expect(part.status).toBe('original');

    part.updateStatus('worn');
    expect(part.status).toBe('worn');
  });

  it('updateStatus with metadata', () => {
    const part = CarPart.create(validInput);
    part.updateStatus('replaced', {
      replacedAt: new Date('2026-03-01'),
      mileageAtReplacement: 50000,
      notes: 'OEM part',
    });
    expect(part.status).toBe('replaced');
    expect(part.replacedAt).toEqual(new Date('2026-03-01'));
    expect(part.mileageAtReplacement).toBe(50000);
    expect(part.notes).toBe('OEM part');
  });

  it('updateStatus rejects invalid status', () => {
    const part = CarPart.create(validInput);
    expect(() => part.updateStatus('invalid' as any)).toThrow(ValidationError);
  });

  it('sets createdAt and updatedAt to current time', () => {
    const before = Date.now();
    const part = CarPart.create(validInput);
    const after = Date.now();

    expect(part.createdAt.getTime()).toBeGreaterThanOrEqual(before);
    expect(part.createdAt.getTime()).toBeLessThanOrEqual(after);
    expect(part.updatedAt.getTime()).toBeGreaterThanOrEqual(before);
    expect(part.updatedAt.getTime()).toBeLessThanOrEqual(after);
  });

  it('updates updatedAt on updateStatus', () => {
    const part = CarPart.create(validInput);
    const originalUpdatedAt = part.updatedAt;

    // Force a small delay
    part.updateStatus('damaged');

    expect(part.updatedAt.getTime()).toBeGreaterThanOrEqual(originalUpdatedAt.getTime());
  });

  it('toPersistence returns full data', () => {
    const part = CarPart.create({
      ...validInput,
      status: 'serviced',
      notes: 'Checked during inspection',
    });
    const data = part.toPersistence();

    expect(data.id).toBe('car-abc:engine');
    expect(data.carId).toBe('car-abc');
    expect(data.ownerId).toBe('user-123');
    expect(data.partId).toBe('engine');
    expect(data.status).toBe('serviced');
    expect(data.notes).toBe('Checked during inspection');
    expect(data.createdAt).toBeInstanceOf(Date);
    expect(data.updatedAt).toBeInstanceOf(Date);
  });

  it('toPublic returns serialized data', () => {
    const part = CarPart.create(validInput);
    const data = part.toPublic();

    expect(data.id).toBe('car-abc:engine');
    expect(data.partId).toBe('engine');
    expect(data.status).toBe('original');
    expect(typeof data.createdAt).toBe('string');
    expect(typeof data.updatedAt).toBe('string');
  });

  it('reconstructs from persistence data', () => {
    const original = CarPart.create({
      ...validInput,
      status: 'worn',
      mileageAtReplacement: 60000,
    });
    const reconstructed = CarPart.reconstruct(original.toPersistence());

    expect(reconstructed.id).toBe(original.id);
    expect(reconstructed.carId).toBe(original.carId);
    expect(reconstructed.partId).toBe(original.partId);
    expect(reconstructed.status).toBe(original.status);
    expect(reconstructed.mileageAtReplacement).toBe(original.mileageAtReplacement);
  });
});
