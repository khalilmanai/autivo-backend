import { ValidationError } from '../../../../shared/errors/index.js';
import {
  type PartStatus,
  PART_STATUS_VALUES,
  isValidPartId,
} from '../value-objects/part-status.vo.js';

export interface CreateCarPartData {
  carId: string;
  ownerId: string;
  partId: string;
  status: PartStatus;
  replacedAt?: Date | null;
  mileageAtReplacement?: number | null;
  notes?: string | null;
}

export interface ReconstructCarPartData extends CreateCarPartData {
  id: string;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * CarPart entity — represents the status of a specific part on a car.
 * Each part zone on a car can be tagged with a status (original, replaced,
 * serviced, worn, or damaged) along with optional replacement metadata.
 */
export class CarPart {
  private readonly _id: string;
  private _carId: string;
  private _ownerId: string;
  private _partId: string;
  private _status: PartStatus;
  private _replacedAt: Date | null;
  private _mileageAtReplacement: number | null;
  private _notes: string | null;
  private readonly _createdAt: Date;
  private _updatedAt: Date;

  private constructor(data: ReconstructCarPartData) {
    this._id = data.id;
    this._carId = data.carId;
    this._ownerId = data.ownerId;
    this._partId = data.partId;
    this._status = data.status;
    this._replacedAt = data.replacedAt ?? null;
    this._mileageAtReplacement = data.mileageAtReplacement ?? null;
    this._notes = data.notes ?? null;
    this._createdAt = data.createdAt;
    this._updatedAt = data.updatedAt;
  }

  static create(data: CreateCarPartData): CarPart {
    if (!isValidPartId(data.partId)) {
      throw new ValidationError('Invalid part ID', [{ field: 'partId', message: `Part ID must be one of the valid zones` }]);
    }
    if (!PART_STATUS_VALUES.includes(data.status)) {
      throw new ValidationError('Invalid part status', [{ field: 'status', message: `Status must be one of: ${PART_STATUS_VALUES.join(', ')}` }]);
    }

    const now = new Date();
    const id = `${data.carId}:${data.partId}`;

    return new CarPart({
      id,
      carId: data.carId,
      ownerId: data.ownerId,
      partId: data.partId,
      status: data.status,
      replacedAt: data.replacedAt,
      mileageAtReplacement: data.mileageAtReplacement,
      notes: data.notes,
      createdAt: now,
      updatedAt: now,
    });
  }

  static reconstruct(data: ReconstructCarPartData): CarPart {
    return new CarPart(data);
  }

  // ─── Getters ──────────────────────────────────────────────

  get id(): string { return this._id; }
  get carId(): string { return this._carId; }
  get ownerId(): string { return this._ownerId; }
  get partId(): string { return this._partId; }
  get status(): PartStatus { return this._status; }
  get replacedAt(): Date | null { return this._replacedAt; }
  get mileageAtReplacement(): number | null { return this._mileageAtReplacement; }
  get notes(): string | null { return this._notes; }
  get createdAt(): Date { return this._createdAt; }
  get updatedAt(): Date { return this._updatedAt; }

  // ─── Behavior ─────────────────────────────────────────────

  updateStatus(status: PartStatus, meta?: { replacedAt?: Date; mileageAtReplacement?: number; notes?: string }): void {
    if (!PART_STATUS_VALUES.includes(status)) {
      throw new ValidationError('Invalid part status', [{ field: 'status', message: `Status must be one of: ${PART_STATUS_VALUES.join(', ')}` }]);
    }
    this._status = status;
    if (meta?.replacedAt !== undefined) this._replacedAt = meta.replacedAt ?? null;
    if (meta?.mileageAtReplacement !== undefined) this._mileageAtReplacement = meta.mileageAtReplacement ?? null;
    if (meta?.notes !== undefined) this._notes = meta.notes ?? null;
    this._updatedAt = new Date();
  }

  // ─── Serialization ────────────────────────────────────────

  toPersistence() {
    return {
      id: this._id,
      carId: this._carId,
      ownerId: this._ownerId,
      partId: this._partId,
      status: this._status,
      replacedAt: this._replacedAt,
      mileageAtReplacement: this._mileageAtReplacement,
      notes: this._notes,
      createdAt: this._createdAt,
      updatedAt: this._updatedAt,
    };
  }

  toPublic() {
    return {
      id: this._id,
      carId: this._carId,
      ownerId: this._ownerId,
      partId: this._partId,
      status: this._status,
      replacedAt: this._replacedAt,
      mileageAtReplacement: this._mileageAtReplacement,
      notes: this._notes,
      createdAt: this._createdAt.toISOString(),
      updatedAt: this._updatedAt.toISOString(),
    };
  }
}
