import { ValidationError } from '../../../../shared/errors/index.js';

export const LANGUAGE_VALUES = ['en', 'fr', 'ar'] as const;
export const DISTANCE_UNIT_VALUES = ['km', 'mi'] as const;
export const CURRENCY_VALUES = ['TND', 'EUR', 'USD'] as const;

export type Language = (typeof LANGUAGE_VALUES)[number];
export type DistanceUnit = (typeof DISTANCE_UNIT_VALUES)[number];
export type Currency = (typeof CURRENCY_VALUES)[number];

export interface UserPreferencesData {
  language: Language;
  distanceUnit: DistanceUnit;
  currency: Currency;
}

export type UserPreferencesPatch = Partial<UserPreferencesData>;

function pickValue<T extends readonly string[]>(
  values: T,
  candidate: string,
  field: string,
  label: string,
): T[number] {
  const found = values.find((value) => value === candidate);
  if (!found) {
    throw new ValidationError(`Unsupported ${label} preference: ${candidate}`, [
      { field, message: `${label} must be one of: ${values.join(', ')}` },
    ]);
  }
  return found;
}

/**
 * Immutable value object guarding user preferences.
 * Invalid states cannot exist — construction is the only way in.
 */
export class UserPreferences {
  private constructor(
    public readonly language: Language,
    public readonly distanceUnit: DistanceUnit,
    public readonly currency: Currency,
  ) {}

  static defaults(): UserPreferences {
    return new UserPreferences('en', 'km', 'TND');
  }

  static create(patch?: UserPreferencesPatch): UserPreferences {
    return UserPreferences.fromData({
      language: patch?.language ?? 'en',
      distanceUnit: patch?.distanceUnit ?? 'km',
      currency: patch?.currency ?? 'TND',
    });
  }

  static fromData(data: UserPreferencesData): UserPreferences {
    return new UserPreferences(
      pickValue(LANGUAGE_VALUES, data.language, 'preferences.language', 'Language'),
      pickValue(DISTANCE_UNIT_VALUES, data.distanceUnit, 'preferences.distanceUnit', 'Distance unit'),
      pickValue(CURRENCY_VALUES, data.currency, 'preferences.currency', 'Currency'),
    );
  }

  update(patch: UserPreferencesPatch): UserPreferences {
    return new UserPreferences(
      patch.language ?? this.language,
      patch.distanceUnit ?? this.distanceUnit,
      patch.currency ?? this.currency,
    );
  }

  toJSON(): UserPreferencesData {
    return {
      language: this.language,
      distanceUnit: this.distanceUnit,
      currency: this.currency,
    };
  }

  equals(other: UserPreferences): boolean {
    return (
      this.language === other.language &&
      this.distanceUnit === other.distanceUnit &&
      this.currency === other.currency
    );
  }
}
