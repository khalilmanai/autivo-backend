import crypto from 'node:crypto';
import { ValidationError } from '../../../../shared/errors/index.js';
import {
  type MaintenanceType,
  MAINTENANCE_TYPE_VALUES,
} from '../value-objects/maintenance.enums.js';

const MAX_TITLE_LENGTH = 200;

export interface CreateMaintenanceData {
  carId: string;
  ownerId: string;
  type: MaintenanceType;
  title: string;
  cost: number;
  mileage?: number | null;
  date?: Date;
  garage?: string | null;
  category?: string | null;
  notes?: string | null;
  parts?: string[];
  nextServiceMileage?: number | null;
}

export interface ReconstructMaintenanceData extends CreateMaintenanceData {
  id: string;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Maintenance entity — represents a single service/repair event on a car.
 * Each record is scoped to a car (carId) and belongs to a user (ownerId).
 */
export class Maintenance {
  private readonly _id: string;
  private _carId: string;
  private _ownerId: string;
  private _type: MaintenanceType;
  private _title: string;
  private _cost: number;
  private _mileage: number | null;
  private _date: Date;
  private _garage: string | null;
  private _category: string | null;
  private _notes: string | null;
  private _parts: string[];
  private _nextServiceMileage: number | null;
  private readonly _createdAt: Date;
  private _updatedAt: Date;

  private constructor(data: ReconstructMaintenanceData) {
    this._id = data.id;
    this._carId = data.carId;
    this._ownerId = data.ownerId;
    this._type = data.type;
    this._title = data.title;
    this._cost = data.cost;
    this._mileage = data.mileage ?? null;
    this._date = data.date ?? new Date();
    this._garage = data.garage ?? null;
    this._category = data.category ?? null;
    this._notes = data.notes ?? null;
    this._parts = data.parts ?? [];
    this._nextServiceMileage = data.nextServiceMileage ?? null;
    this._createdAt = data.createdAt;
    this._updatedAt = data.updatedAt;
  }

  static create(data: CreateMaintenanceData): Maintenance {
    if (!MAINTENANCE_TYPE_VALUES.includes(data.type)) {
      throw new ValidationError('Invalid maintenance type', [
        { field: 'type', message: `Type must be one of: ${MAINTENANCE_TYPE_VALUES.join(', ')}` },
      ]);
    }
    Maintenance.validateRequiredString('title', data.title, 1, MAX_TITLE_LENGTH);
    Maintenance.validateNonNegative('cost', data.cost);

    const now = new Date();
    return new Maintenance({
      id: crypto.randomUUID(),
      carId: data.carId,
      ownerId: data.ownerId,
      type: data.type,
      title: data.title.trim(),
      cost: data.cost,
      mileage: data.mileage ?? null,
      date: data.date ?? now,
      garage: data.garage?.trim() ?? null,
      category: data.category?.trim() ?? null,
      notes: data.notes?.trim() ?? null,
      parts: data.parts ?? [],
      nextServiceMileage: data.nextServiceMileage ?? null,
      createdAt: now,
      updatedAt: now,
    });
  }

  static reconstruct(data: ReconstructMaintenanceData): Maintenance {
    return new Maintenance(data);
  }

  // ─── Getters ──────────────────────────────────────────────

  get id(): string { return this._id; }
  get carId(): string { return this._carId; }
  get ownerId(): string { return this._ownerId; }
  get type(): MaintenanceType { return this._type; }
  get title(): string { return this._title; }
  get cost(): number { return this._cost; }
  get mileage(): number | null { return this._mileage; }
  get date(): Date { return this._date; }
  get garage(): string | null { return this._garage; }
  get category(): string | null { return this._category; }
  get notes(): string | null { return this._notes; }
  get parts(): string[] { return [...this._parts]; }
  get nextServiceMileage(): number | null { return this._nextServiceMileage; }
  get createdAt(): Date { return this._createdAt; }
  get updatedAt(): Date { return this._updatedAt; }

  // ─── Behavior ─────────────────────────────────────────────

  updateProfile(fields: {
    type?: MaintenanceType;
    title?: string;
    cost?: number;
    mileage?: number | null;
    date?: Date;
    garage?: string | null;
    category?: string | null;
    notes?: string | null;
    parts?: string[];
    nextServiceMileage?: number | null;
  }): void {
    if (fields.type !== undefined) {
      if (!MAINTENANCE_TYPE_VALUES.includes(fields.type)) {
        throw new ValidationError('Invalid maintenance type', [
          { field: 'type', message: `Type must be one of: ${MAINTENANCE_TYPE_VALUES.join(', ')}` },
        ]);
      }
      this._type = fields.type;
    }
    if (fields.title !== undefined) {
      Maintenance.validateRequiredString('title', fields.title, 1, MAX_TITLE_LENGTH);
      this._title = fields.title.trim();
    }
    if (fields.cost !== undefined) {
      Maintenance.validateNonNegative('cost', fields.cost);
      this._cost = fields.cost;
    }
    if (fields.mileage !== undefined) this._mileage = fields.mileage;
    if (fields.date !== undefined) this._date = fields.date;
    if (fields.garage !== undefined) this._garage = fields.garage?.trim() ?? null;
    if (fields.category !== undefined) this._category = fields.category?.trim() ?? null;
    if (fields.notes !== undefined) this._notes = fields.notes?.trim() ?? null;
    if (fields.parts !== undefined) this._parts = fields.parts;
    if (fields.nextServiceMileage !== undefined) this._nextServiceMileage = fields.nextServiceMileage;
    this._updatedAt = new Date();
  }

  // ─── Validation helpers ───────────────────────────────────

  private static validateRequiredString(field: string, value: string, min: number, max: number): void {
    const trimmed = value?.trim();
    if (!trimmed || trimmed.length < min) {
      throw new ValidationError(`${field} is required`, [{ field, message: `${field} must be at least ${min} character(s)` }]);
    }
    if (trimmed.length > max) {
      throw new ValidationError(`${field} is too long`, [{ field, message: `${field} must be at most ${max} characters` }]);
    }
  }

  private static validateNonNegative(field: string, value: number): void {
    if (typeof value !== 'number' || value < 0) {
      throw new ValidationError(`${field} must be non-negative`, [{ field, message: `${field} must be ≥ 0` }]);
    }
  }

  // ─── Serialization ────────────────────────────────────────

  toPersistence() {
    return {
      id: this._id,
      carId: this._carId,
      ownerId: this._ownerId,
      type: this._type,
      title: this._title,
      cost: this._cost,
      mileage: this._mileage,
      date: this._date,
      garage: this._garage,
      category: this._category,
      notes: this._notes,
      parts: this._parts,
      nextServiceMileage: this._nextServiceMileage,
      createdAt: this._createdAt,
      updatedAt: this._updatedAt,
    };
  }

  toPublic() {
    return {
      id: this._id,
      carId: this._carId,
      ownerId: this._ownerId,
      type: this._type,
      title: this._title,
      cost: this._cost,
      mileage: this._mileage,
      date: this._date.toISOString(),
      garage: this._garage,
      category: this._category,
      notes: this._notes,
      parts: this._parts,
      nextServiceMileage: this._nextServiceMileage,
      createdAt: this._createdAt.toISOString(),
      updatedAt: this._updatedAt.toISOString(),
    };
  }
}
