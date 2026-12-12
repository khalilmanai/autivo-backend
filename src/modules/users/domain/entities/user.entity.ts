import { randomUUID } from 'node:crypto';

import { ValidationError } from '../../../../shared/errors/index.js';
import {
  UserPreferences,
  type UserPreferencesData,
  type UserPreferencesPatch,
} from '../value-objects/user-preferences.vo.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const EMAIL_MAX_LENGTH = 254;
const AVATAR_MAX_LENGTH = 512;

export type AuthProvider = 'local' | 'google';

export interface RegisterUserData {
  firstName: string;
  lastName: string;
  email: string;
  passwordHash: string;
  avatar?: string | null;
  preferences?: UserPreferencesPatch;
}

export interface CreateOAuthUserData {
  firstName: string;
  lastName: string;
  email: string;
  emailVerified: boolean;
  avatar?: string | null;
  googleId: string;
  preferences?: UserPreferencesPatch;
}

export interface ReconstructUserData {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  passwordHash: string | null;
  avatar: string | null;
  isEmailVerified: boolean;
  isActive: boolean;
  authProvider: AuthProvider;
  googleId: string | null;
  preferences: UserPreferencesData;
  createdAt: Date;
  updatedAt: Date;
}

/** Public shape — guaranteed to never contain the password hash. */
export interface PublicUserData {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  avatar: string | null;
  isEmailVerified: boolean;
  isActive: boolean;
  authProvider: AuthProvider;
  preferences: UserPreferencesData;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * User aggregate root.
 *
 * All state transitions go through behavior methods — an invalid User can
 * never exist in memory. Password hashing happens OUTSIDE the entity
 * (application layer via the PasswordHasher port); the entity only ever
 * stores/rotates an already-computed hash.
 */
export class User {
  private readonly _id: string;
  private _firstName: string;
  private _lastName: string;
  private _email: string;
  private _passwordHash: string | null;
  private _avatar: string | null;
  private _isEmailVerified: boolean;
  private _isActive: boolean;
  private _authProvider: AuthProvider;
  private _googleId: string | null;
  private _preferences: UserPreferences;
  private readonly _createdAt: Date;
  private _updatedAt: Date;

  private constructor(data: ReconstructUserData, preferences: UserPreferences) {
    this._id = data.id;
    this._firstName = data.firstName;
    this._lastName = data.lastName;
    this._email = data.email;
    this._passwordHash = data.passwordHash;
    this._avatar = data.avatar;
    this._isEmailVerified = data.isEmailVerified;
    this._isActive = data.isActive;
    this._authProvider = data.authProvider;
    this._googleId = data.googleId;
    this._preferences = preferences;
    this._createdAt = data.createdAt;
    this._updatedAt = data.updatedAt;
  }

  /** Factory for brand-new users (email/password registration). */
  static create(input: RegisterUserData): User {
    const preferences = UserPreferences.create(input.preferences);
    const now = new Date();

    return new User(
      {
        id: randomUUID(),
        firstName: User.validateName(input.firstName, 'First name', 'firstName'),
        lastName: User.validateName(input.lastName, 'Last name', 'lastName'),
        email: User.normalizeAndValidateEmail(input.email),
        passwordHash: input.passwordHash,
        avatar: User.validateAvatar(input.avatar),
        isEmailVerified: false,
        isActive: true,
        authProvider: 'local',
        googleId: null,
        preferences: preferences.toJSON(),
        createdAt: now,
        updatedAt: now,
      },
      preferences,
    );
  }

  /** Factory for OAuth users (Google sign-in). No password hash required. */
  static createOAuthUser(input: CreateOAuthUserData): User {
    const preferences = UserPreferences.create(input.preferences);
    const now = new Date();

    return new User(
      {
        id: randomUUID(),
        firstName: User.validateName(input.firstName, 'First name', 'firstName'),
        lastName: User.validateName(input.lastName, 'Last name', 'lastName'),
        email: User.normalizeAndValidateEmail(input.email),
        passwordHash: null,
        avatar: User.validateAvatar(input.avatar),
        isEmailVerified: input.emailVerified,
        isActive: true,
        authProvider: 'google',
        googleId: input.googleId,
        preferences: preferences.toJSON(),
        createdAt: now,
        updatedAt: now,
      },
      preferences,
    );
  }

  /** Factory for rebuilding a user from stored data (used by repositories). */
  static reconstruct(data: ReconstructUserData): User {
    return new User(data, UserPreferences.fromData(data.preferences));
  }

  // ---- getters ----

  get id(): string {
    return this._id;
  }

  get firstName(): string {
    return this._firstName;
  }

  get lastName(): string {
    return this._lastName;
  }

  get fullName(): string {
    return `${this._firstName} ${this._lastName}`;
  }

  get email(): string {
    return this._email;
  }

  get passwordHash(): string | null {
    return this._passwordHash;
  }

  /** @deprecated Use `passwordHash` getter instead */
  getPasswordHash(): string {
    if (!this._passwordHash) {
      throw new ValidationError('This account has no password set', [
        { field: 'password', message: 'This account has no password set' },
      ]);
    }
    return this._passwordHash;
  }

  get avatar(): string | null {
    return this._avatar;
  }

  get isEmailVerified(): boolean {
    return this._isEmailVerified;
  }

  get isActive(): boolean {
    return this._isActive;
  }

  get authProvider(): AuthProvider {
    return this._authProvider;
  }

  get googleId(): string | null {
    return this._googleId;
  }

  get preferences(): UserPreferences {
    return this._preferences;
  }

  get createdAt(): Date {
    return this._createdAt;
  }

  get updatedAt(): Date {
    return this._updatedAt;
  }

  hasPassword(): boolean {
    return this._passwordHash !== null;
  }

  // ---- behavior ----

  changeEmail(newEmail: string): void {
    this._email = User.normalizeAndValidateEmail(newEmail);
    this.touch();
  }

  updateProfile(patch: { firstName?: string; lastName?: string; avatar?: string | null }): void {
    if (patch.firstName !== undefined) {
      this._firstName = User.validateName(patch.firstName, 'First name', 'firstName');
    }
    if (patch.lastName !== undefined) {
      this._lastName = User.validateName(patch.lastName, 'Last name', 'lastName');
    }
    if (patch.avatar !== undefined) {
      this._avatar = User.validateAvatar(patch.avatar);
    }
    this.touch();
  }

  changePasswordHash(newPasswordHash: string): void {
    if (!newPasswordHash || newPasswordHash.length < 20) {
      throw new ValidationError('A valid password hash must be provided', [
        { field: 'passwordHash', message: 'A valid password hash must be provided' },
      ]);
    }
    this._passwordHash = newPasswordHash;
    this.touch();
  }

  linkGoogleAccount(googleId: string): void {
    this._authProvider = 'google';
    this._googleId = googleId;
    this.touch();
  }

  updatePreferences(patch: UserPreferencesPatch): void {
    this._preferences = this._preferences.update(patch);
    this.touch();
  }

  markEmailVerified(): void {
    this._isEmailVerified = true;
    this.touch();
  }

  deactivate(): void {
    this._isActive = false;
    this.touch();
  }

  reactivate(): void {
    this._isActive = true;
    this.touch();
  }

  // ---- serialization ----

  /** Full persistence shape (includes password hash) — for repositories/mappers ONLY. */
  toPersistence(): ReconstructUserData {
    return {
      id: this._id,
      firstName: this._firstName,
      lastName: this._lastName,
      email: this._email,
      passwordHash: this._passwordHash,
      avatar: this._avatar,
      isEmailVerified: this._isEmailVerified,
      isActive: this._isActive,
      authProvider: this._authProvider,
      googleId: this._googleId,
      preferences: this._preferences.toJSON(),
      createdAt: this._createdAt,
      updatedAt: this._updatedAt,
    };
  }

  /** Safe public shape — NEVER includes the password hash. */
  toPublic(): PublicUserData {
    return {
      id: this._id,
      firstName: this._firstName,
      lastName: this._lastName,
      email: this._email,
      avatar: this._avatar,
      isEmailVerified: this._isEmailVerified,
      isActive: this._isActive,
      authProvider: this._authProvider,
      preferences: this._preferences.toJSON(),
      createdAt: this._createdAt,
      updatedAt: this._updatedAt,
    };
  }

  // ---- private helpers ----

  private touch(): void {
    this._updatedAt = new Date();
  }

  private static normalizeAndValidateEmail(email: string): string {
    const normalized = email.trim().toLowerCase();
    if (!normalized || normalized.length > EMAIL_MAX_LENGTH || !EMAIL_REGEX.test(normalized)) {
      throw new ValidationError('Please provide a valid email address', [
        { field: 'email', message: 'Please provide a valid email address' },
      ]);
    }
    return normalized;
  }

  private static validateName(name: string, label: string, field: string): string {
    const trimmed = name.trim();
    if (trimmed.length < 2 || trimmed.length > 40) {
      throw new ValidationError(`${label} must be between 2 and 40 characters long`, [
        { field, message: `${label} must be between 2 and 40 characters long` },
      ]);
    }
    return trimmed;
  }

  private static validateAvatar(avatar: string | null | undefined): string | null {
    if (avatar === null || avatar === undefined) return null;
    const trimmed = avatar.trim();
    if (trimmed.length === 0) return null;
    if (trimmed.length > AVATAR_MAX_LENGTH) {
      throw new ValidationError('Avatar must be at most 512 characters long', [
        { field: 'avatar', message: 'Avatar must be at most 512 characters long' },
      ]);
    }
    return trimmed;
  }
}
