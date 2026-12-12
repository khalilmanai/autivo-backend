import { randomUUID } from 'node:crypto';

import { ValidationError } from '../../../../shared/errors/index.js';
import {
  type CarStatus,
  type FuelType,
  FUEL_TYPE_VALUES,
} from '../value-objects/car.enums.js';

const VIN_LENGTH = 17;
const MAX_STRING_LENGTH = 100;

export interface IdentificationData {
  method: 'VIN' | 'MANUAL';
  provider: string | null;
  confidence: 'HIGH' | 'MEDIUM' | 'LOW' | 'USER_PROVIDED';
  confirmedByUser: boolean;
  confirmedAt: Date | null;
}

export interface CreateCarData {
  ownerId: string;
  make: string;
  model: string;
  year: number;
  fuelType: FuelType;
  transmission: string;
  mileage: number;
  color: string;
  colorName: string;
  vin: string;
  licensePlate: string;
  engine: string;
  status: CarStatus;
  image?: string | null;
  serviceInterval: number;
  identification?: IdentificationData;
}

export interface ReconstructCarData extends CreateCarData {
  id: string;
  createdAt: Date;
  updatedAt: Date;
  identification?: IdentificationData;
}

/**
 * Car aggregate root.
 *
 * All state transitions go through behavior methods — an invalid Car can
 * never exist in memory. The car belongs to a user (ownerId) and all
 * mutations are scoped to that ownership.
 */
export class Car {
  private readonly _id: string;
  private _ownerId: string;
  private _make: string;
  private _model: string;
  private _year: number;
  private _fuelType: FuelType;
  private _transmission: string;
  private _mileage: number;
  private _color: string;
  private _colorName: string;
  private _vin: string;
  private _licensePlate: string;
  private _engine: string;
  private _status: CarStatus;
  private _image: string | null;
  private _serviceInterval: number;
  private _identification: IdentificationData;
  private readonly _createdAt: Date;
  private _updatedAt: Date;

  private constructor(data: ReconstructCarData) {
    this._id = data.id;
    this._ownerId = data.ownerId;
    this._make = data.make;
    this._model = data.model;
    this._year = data.year;
    this._fuelType = data.fuelType;
    this._transmission = data.transmission;
    this._mileage = data.mileage;
    this._color = data.color;
    this._colorName = data.colorName;
    this._vin = data.vin;
    this._licensePlate = data.licensePlate;
    this._engine = data.engine;
    this._status = data.status;
    this._image = data.image ?? null;
    this._serviceInterval = data.serviceInterval;
    this._identification = data.identification ?? {
      method: 'MANUAL',
      provider: null,
      confidence: 'USER_PROVIDED',
      confirmedByUser: true,
      confirmedAt: new Date(),
    };
    this._createdAt = data.createdAt;
    this._updatedAt = data.updatedAt;
  }

  /** Factory for brand-new cars. */
  static create(input: CreateCarData): Car {
    const now = new Date();

    return new Car({
      id: randomUUID(),
      ownerId: Car.validateRequired(input.ownerId, 'ownerId'),
      make: Car.validateString(input.make, 'Make', 'make'),
      model: Car.validateString(input.model, 'Model', 'model'),
      year: Car.validateYear(input.year),
      fuelType: Car.validateEnum(input.fuelType, FUEL_TYPE_VALUES, 'fuelType', 'Fuel type'),
      transmission: Car.validateString(input.transmission, 'Transmission', 'transmission'),
      mileage: Car.validateNonNegative(input.mileage, 'mileage'),
      color: Car.validateString(input.color, 'Color', 'color'),
      colorName: Car.validateString(input.colorName, 'Color name', 'colorName'),
      vin: Car.validateVin(input.vin),
      licensePlate: Car.validateString(input.licensePlate, 'License plate', 'licensePlate'),
      engine: Car.validateString(input.engine, 'Engine', 'engine'),
      status: input.status ?? 'active',
      image: input.image ?? null,
      serviceInterval: Car.validateNonNegative(input.serviceInterval, 'serviceInterval'),
      identification: input.identification,
      createdAt: now,
      updatedAt: now,
    });
  }

  /** Factory for rebuilding a car from stored data (used by repositories). */
  static reconstruct(data: ReconstructCarData): Car {
    return new Car(data);
  }

  // ---- getters ----

  get id(): string { return this._id; }
  get ownerId(): string { return this._ownerId; }
  get make(): string { return this._make; }
  get model(): string { return this._model; }
  get year(): number { return this._year; }
  get fuelType(): FuelType { return this._fuelType; }
  get transmission(): string { return this._transmission; }
  get mileage(): number { return this._mileage; }
  get color(): string { return this._color; }
  get colorName(): string { return this._colorName; }
  get vin(): string { return this._vin; }
  get licensePlate(): string { return this._licensePlate; }
  get engine(): string { return this._engine; }
  get status(): CarStatus { return this._status; }
  get image(): string | null { return this._image; }
  get serviceInterval(): number { return this._serviceInterval; }
  get identification(): IdentificationData { return this._identification; }
  get createdAt(): Date { return this._createdAt; }
  get updatedAt(): Date { return this._updatedAt; }

  get statusLabel(): string {
    switch (this._status) {
      case 'active': return 'Everything looks good';
      case 'maintenance': return 'Maintenance due soon';
      case 'inactive': return 'Vehicle inactive';
    }
  }

  get fuelLabel(): string {
    switch (this._fuelType) {
      case 'gasoline': return 'Petrol';
      case 'diesel': return 'Diesel';
      case 'electric': return 'Electric';
      case 'hybrid': return 'Hybrid';
      case 'flex_fuel': return 'Flex Fuel';
    }
  }

  // ---- behavior ----

  updateProfile(patch: {
    make?: string;
    model?: string;
    year?: number;
    fuelType?: FuelType;
    transmission?: string;
    color?: string;
    colorName?: string;
    vin?: string;
    licensePlate?: string;
    engine?: string;
    image?: string | null;
  }): void {
    if (patch.make !== undefined) this._make = Car.validateString(patch.make, 'Make', 'make');
    if (patch.model !== undefined) this._model = Car.validateString(patch.model, 'Model', 'model');
    if (patch.year !== undefined) this._year = Car.validateYear(patch.year);
    if (patch.fuelType !== undefined) this._fuelType = Car.validateEnum(patch.fuelType, FUEL_TYPE_VALUES, 'fuelType', 'Fuel type');
    if (patch.transmission !== undefined) this._transmission = Car.validateString(patch.transmission, 'Transmission', 'transmission');
    if (patch.color !== undefined) this._color = Car.validateString(patch.color, 'Color', 'color');
    if (patch.colorName !== undefined) this._colorName = Car.validateString(patch.colorName, 'Color name', 'colorName');
    if (patch.vin !== undefined) this._vin = Car.validateVin(patch.vin);
    if (patch.licensePlate !== undefined) this._licensePlate = Car.validateString(patch.licensePlate, 'License plate', 'licensePlate');
    if (patch.engine !== undefined) this._engine = Car.validateString(patch.engine, 'Engine', 'engine');
    if (patch.image !== undefined) this._image = patch.image ?? null;
    this.touch();
  }

  updateMileage(km: number): void {
    this._mileage = Car.validateNonNegative(km, 'mileage');
    this.touch();
  }

  updateServiceInterval(km: number): void {
    this._serviceInterval = Car.validateNonNegative(km, 'serviceInterval');
    this.touch();
  }

  deactivate(): void {
    this._status = 'inactive';
    this.touch();
  }

  reactivate(): void {
    this._status = 'active';
    this.touch();
  }

  markMaintenanceDue(): void {
    this._status = 'maintenance';
    this.touch();
  }

  /**
   * Replaces the provenance of the vehicle identification. Used when the
   * client confirms a VIN decode so the record no longer claims the data was
   * entered manually.
   */
  updateIdentification(patch: Partial<IdentificationData>): void {
    this._identification = {
      method: patch.method ?? this._identification.method,
      provider: patch.provider !== undefined ? patch.provider : this._identification.provider,
      confidence: patch.confidence ?? this._identification.confidence,
      confirmedByUser: patch.confirmedByUser ?? this._identification.confirmedByUser,
      confirmedAt:
        patch.confirmedAt !== undefined
          ? patch.confirmedAt
          : this._identification.confirmedAt,
    };
    this.touch();
  }

  // ---- serialization ----

  /** Full persistence shape — for repositories/mappers ONLY. */
  toPersistence(): ReconstructCarData {
    return {
      id: this._id,
      ownerId: this._ownerId,
      make: this._make,
      model: this._model,
      year: this._year,
      fuelType: this._fuelType,
      transmission: this._transmission,
      mileage: this._mileage,
      color: this._color,
      colorName: this._colorName,
      vin: this._vin,
      licensePlate: this._licensePlate,
      engine: this._engine,
      status: this._status,
      image: this._image,
      serviceInterval: this._serviceInterval,
      identification: this._identification,
      createdAt: this._createdAt,
      updatedAt: this._updatedAt,
    };
  }

  /** Safe public shape. */
  toPublic(): ReconstructCarData {
    return this.toPersistence();
  }

  // ---- private helpers ----

  private touch(): void {
    this._updatedAt = new Date();
  }

  private static validateRequired(value: string, field: string): string {
    const trimmed = value.trim();
    if (!trimmed) {
      throw new ValidationError(`${field} is required`, [
        { field, message: `${field} is required` },
      ]);
    }
    return trimmed;
  }

  private static validateString(value: string, label: string, field: string): string {
    const trimmed = value.trim();
    if (!trimmed || trimmed.length > MAX_STRING_LENGTH) {
      throw new ValidationError(`${label} must be between 1 and ${MAX_STRING_LENGTH} characters`, [
        { field, message: `${label} must be between 1 and ${MAX_STRING_LENGTH} characters` },
      ]);
    }
    return trimmed;
  }

  private static validateYear(year: number): number {
    if (!Number.isInteger(year) || year < 1900 || year > 2099) {
      throw new ValidationError('Year must be between 1900 and 2099', [
        { field: 'year', message: 'Year must be between 1900 and 2099' },
      ]);
    }
    return year;
  }

  private static validateNonNegative(value: number, field: string): number {
    if (!Number.isFinite(value) || value < 0) {
      throw new ValidationError(`${field} must be a non-negative number`, [
        { field, message: `${field} must be a non-negative number` },
      ]);
    }
    return Math.round(value);
  }

  private static validateVin(vin: string): string {
    const trimmed = vin.trim().toUpperCase();
    if (trimmed === '') return '';
    if (trimmed.length !== VIN_LENGTH) {
      throw new ValidationError(`VIN must be exactly ${VIN_LENGTH} characters`, [
        { field: 'vin', message: `VIN must be exactly ${VIN_LENGTH} characters` },
      ]);
    }
    return trimmed;
  }

  private static validateEnum<T extends readonly string[]>(
    value: string,
    validValues: T,
    field: string,
    label: string,
  ): T[number] {
    const found = validValues.find((v) => v === value);
    if (!found) {
      throw new ValidationError(`${label} must be one of: ${validValues.join(', ')}`, [
        { field, message: `${label} must be one of: ${validValues.join(', ')}` },
      ]);
    }
    return found;
  }
}
