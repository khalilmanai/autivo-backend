import type { OpenAPIV3 } from 'openapi-types';

/**
 * Reusable OpenAPI component schemas.
 *
 * These map 1:1 to the application's actual response/request shapes.
 * When adding a new module, add its schemas here and reference them via
 * $ref in the route JSDoc annotations.
 *
 * Scaling: this file grows linearly with API surface area. If it becomes
 * large, split into per-domain files (e.g., auth-schemas.ts, user-schemas.ts)
 * and merge them in index.ts.
 */

// ─── Shared / Envelope ─────────────────────────────────────────────

const FieldIssue: OpenAPIV3.SchemaObject = {
  type: 'object',
  required: ['field', 'message'],
  properties: {
    field: {
      type: 'string',
      description: 'Dot-separated path to the offending field (e.g. "email", "preferences.language")',
      example: 'email',
    },
    message: {
      type: 'string',
      description: 'Human-readable validation message',
      example: 'Please provide a valid email address',
    },
  },
};

const ErrorResponse: OpenAPIV3.SchemaObject = {
  type: 'object',
  required: ['success', 'error'],
  properties: {
    success: { type: 'boolean', enum: [false] },
    error: {
      type: 'object',
      required: ['code', 'message'],
      properties: {
        code: {
          type: 'string',
          description: 'Machine-readable error code',
          example: 'VALIDATION_ERROR',
        },
        message: {
          type: 'string',
          description: 'Human-readable error description',
          example: 'The submitted data is invalid',
        },
        details: {
          type: 'array',
          items: { '$ref': '#/components/schemas/FieldIssue' },
          description: 'Per-field validation errors (present only for 422 VALIDATION_ERROR)',
        },
      },
    },
  },
};

// ─── User ──────────────────────────────────────────────────────────

const UserPreferences: OpenAPIV3.SchemaObject = {
  type: 'object',
  properties: {
    language: {
      type: 'string',
      enum: ['en', 'fr', 'ar'],
      description: 'UI language preference',
      example: 'en',
    },
    distanceUnit: {
      type: 'string',
      enum: ['km', 'mi'],
      description: 'Distance measurement unit',
      example: 'km',
    },
    currency: {
      type: 'string',
      enum: ['TND', 'EUR', 'USD'],
      description: 'Currency for monetary values',
      example: 'TND',
    },
  },
};

const UserProfile: OpenAPIV3.SchemaObject = {
  type: 'object',
  required: ['id', 'firstName', 'lastName', 'email', 'avatar', 'isEmailVerified', 'isActive', 'authProvider', 'preferences', 'createdAt', 'updatedAt'],
  properties: {
    id: {
      type: 'string',
      format: 'uuid',
      description: 'Unique user identifier',
      example: '550e8400-e29b-41d4-a716-446655440000',
    },
    firstName: {
      type: 'string',
      description: 'User first name',
      example: 'Ahmed',
    },
    lastName: {
      type: 'string',
      description: 'User last name',
      example: 'Ben Ali',
    },
    email: {
      type: 'string',
      format: 'email',
      description: 'Normalized email address (lowercased)',
      example: 'ahmed@example.com',
    },
    avatar: {
      type: 'string',
      nullable: true,
      description: 'Avatar URL or null if not set',
      example: null,
    },
    isEmailVerified: {
      type: 'boolean',
      description: 'Whether the email has been verified',
      example: false,
    },
    isActive: {
      type: 'boolean',
      description: 'Whether the account is active',
      example: true,
    },
    authProvider: {
      type: 'string',
      enum: ['local', 'google'],
      description: 'Authentication provider used to create the account',
      example: 'local',
    },
    preferences: { '$ref': '#/components/schemas/UserPreferences' },
    createdAt: {
      type: 'string',
      format: 'date-time',
      description: 'Account creation timestamp (ISO 8601)',
      example: '2026-09-01T12:00:00.000Z',
    },
    updatedAt: {
      type: 'string',
      format: 'date-time',
      description: 'Last profile update timestamp (ISO 8601)',
      example: '2026-09-01T12:00:00.000Z',
    },
  },
};

// ─── Authentication ────────────────────────────────────────────────

const AuthTokens: OpenAPIV3.SchemaObject = {
  type: 'object',
  required: ['accessToken', 'refreshToken', 'tokenType', 'accessTokenExpiresIn', 'refreshTokenExpiresAt'],
  properties: {
    accessToken: {
      type: 'string',
      description: 'Short-lived JWT access token (stateless)',
      example: 'eyJhbGciOiJIUzI1NiIs...',
    },
    refreshToken: {
      type: 'string',
      description: 'Long-lived JWT refresh token. Store securely (e.g. Keychain/Keystore).',
      example: 'eyJhbGciOiJIUzI1NiIs...',
    },
    tokenType: {
      type: 'string',
      enum: ['Bearer'],
      description: 'Token type prefix for the Authorization header',
      example: 'Bearer',
    },
    accessTokenExpiresIn: {
      type: 'number',
      description: 'Access token lifetime in seconds',
      example: 900,
    },
    refreshTokenExpiresAt: {
      type: 'string',
      format: 'date-time',
      description: 'Refresh token expiry timestamp (ISO 8601)',
      example: '2026-09-08T12:00:00.000Z',
    },
  },
};

const AuthResult: OpenAPIV3.SchemaObject = {
  type: 'object',
  required: ['user', 'tokens'],
  properties: {
    user: { '$ref': '#/components/schemas/UserProfile' },
    tokens: { '$ref': '#/components/schemas/AuthTokens' },
  },
};

// ─── Health ────────────────────────────────────────────────────────

const HealthResponse: OpenAPIV3.SchemaObject = {
  type: 'object',
  required: ['status', 'service', 'timestamp'],
  properties: {
    status: {
      type: 'string',
      enum: ['up'],
      description: 'Service liveness indicator',
      example: 'up',
    },
    service: {
      type: 'string',
      description: 'Service identifier',
      example: 'autivo-backend',
    },
    timestamp: {
      type: 'string',
      format: 'date-time',
      description: 'Current server time (ISO 8601)',
      example: '2026-09-01T12:00:00.000Z',
    },
  },
};

// ─── Request Bodies ────────────────────────────────────────────────

const RegisterBody: OpenAPIV3.SchemaObject = {
  type: 'object',
  required: ['firstName', 'lastName', 'email', 'password'],
  properties: {
    firstName: {
      type: 'string',
      minLength: 2,
      maxLength: 40,
      description: 'User first name (2-40 characters, letters/apostrophes/hyphens/spaces)',
      example: 'Ahmed',
    },
    lastName: {
      type: 'string',
      minLength: 2,
      maxLength: 40,
      description: 'User last name (2-40 characters, letters/apostrophes/hyphens/spaces)',
      example: 'Ben Ali',
    },
    email: {
      type: 'string',
      format: 'email',
      description: 'Email address (will be normalized to lowercase)',
      example: 'ahmed@example.com',
    },
    password: {
      type: 'string',
      minLength: 8,
      maxLength: 128,
      description: 'Password (8-128 chars, must contain lowercase, uppercase, digit, and special character)',
      example: 'StrongPass1!',
    },
    preferences: {
      '$ref': '#/components/schemas/UserPreferences',
      description: 'Optional language/distance/currency preferences (defaults: en/km/TND)',
    },
  },
};

const LoginBody: OpenAPIV3.SchemaObject = {
  type: 'object',
  required: ['email', 'password'],
  properties: {
    email: {
      type: 'string',
      format: 'email',
      description: 'Registered email address',
      example: 'ahmed@example.com',
    },
    password: {
      type: 'string',
      minLength: 1,
      maxLength: 128,
      description: 'Account password',
      example: 'StrongPass1!',
    },
  },
};

const RefreshBody: OpenAPIV3.SchemaObject = {
  type: 'object',
  required: ['refreshToken'],
  properties: {
    refreshToken: {
      type: 'string',
      minLength: 20,
      maxLength: 4096,
      description: 'A valid refresh token received during login or registration',
      example: 'eyJhbGciOiJIUzI1NiIs...',
    },
  },
};

const LogoutBody: OpenAPIV3.SchemaObject = {
  type: 'object',
  properties: {
    refreshToken: {
      type: 'string',
      minLength: 20,
      maxLength: 4096,
      description: 'The refresh token to revoke. If omitted, the request is still successful (idempotent).',
      example: 'eyJhbGciOiJIUzI1NiIs...',
    },
  },
};

const ForgotPasswordBody: OpenAPIV3.SchemaObject = {
  type: 'object',
  required: ['email'],
  properties: {
    email: {
      type: 'string',
      format: 'email',
      description: 'The email associated with the account. Response is identical whether or not the email exists.',
      example: 'ahmed@example.com',
    },
  },
};

const ResetPasswordBody: OpenAPIV3.SchemaObject = {
  type: 'object',
  required: ['token', 'password'],
  properties: {
    token: {
      type: 'string',
      minLength: 20,
      maxLength: 256,
      description: 'Password reset token received via the reset-password flow',
      example: 'a1b2c3d4e5f6g7h8i9j0...',
    },
    password: {
      type: 'string',
      minLength: 8,
      maxLength: 128,
      description: 'New password (8-128 chars, must contain lowercase, uppercase, digit, and special character)',
      example: 'NewStrongPass1!',
    },
  },
};

const MessageResponse: OpenAPIV3.SchemaObject = {
  type: 'object',
  required: ['message'],
  properties: {
    message: {
      type: 'string',
      description: 'Human-readable status message',
      example: 'Logged out successfully',
    },
  },
};

// ─── Cars ──────────────────────────────────────────────────────────

const CarProfile: OpenAPIV3.SchemaObject = {
  type: 'object',
  required: ['id', 'ownerId', 'make', 'model', 'year', 'fuelType', 'transmission', 'mileage', 'color', 'colorName', 'vin', 'licensePlate', 'engine', 'status', 'statusLabel', 'fuelLabel', 'serviceInterval', 'createdAt', 'updatedAt'],
  properties: {
    id: { type: 'string', format: 'uuid', description: 'Unique car identifier' },
    ownerId: { type: 'string', format: 'uuid', description: 'Owner user ID' },
    make: { type: 'string', example: 'BMW', description: 'Vehicle manufacturer' },
    model: { type: 'string', example: '320d', description: 'Vehicle model' },
    year: { type: 'integer', example: 2019, minimum: 1900, maximum: 2099 },
    fuelType: { type: 'string', enum: ['gasoline', 'diesel', 'electric', 'hybrid'] },
    transmission: { type: 'string', example: 'Automatic' },
    mileage: { type: 'number', example: 126420, description: 'Current odometer reading' },
    color: { type: 'string', example: '#2B2E33', description: 'Hex color code' },
    colorName: { type: 'string', example: 'Mineral Gray' },
    vin: { type: 'string', example: 'WBA8E9C50GK123456', minLength: 17, maxLength: 17 },
    licensePlate: { type: 'string', example: '123 TU 456' },
    engine: { type: 'string', example: '2.0L Turbo Diesel' },
    status: { type: 'string', enum: ['active', 'maintenance', 'inactive'] },
    statusLabel: { type: 'string', example: 'Everything looks good' },
    fuelLabel: { type: 'string', example: 'Diesel' },
    image: { type: 'string', nullable: true, description: 'Image URL' },
    serviceInterval: { type: 'number', example: 10000, description: 'Km between services' },
    createdAt: { type: 'string', format: 'date-time' },
    updatedAt: { type: 'string', format: 'date-time' },
  },
};

const CreateCarBody: OpenAPIV3.SchemaObject = {
  type: 'object',
  required: ['make', 'model', 'year', 'fuelType', 'transmission', 'mileage', 'color', 'colorName', 'vin', 'licensePlate', 'engine'],
  properties: {
    make: { type: 'string', minLength: 1, maxLength: 50, example: 'BMW' },
    model: { type: 'string', minLength: 1, maxLength: 50, example: '320d' },
    year: { type: 'integer', minimum: 1900, maximum: 2099, example: 2019 },
    fuelType: { type: 'string', enum: ['gasoline', 'diesel', 'electric', 'hybrid'] },
    transmission: { type: 'string', minLength: 1, maxLength: 30, example: 'Automatic' },
    mileage: { type: 'number', minimum: 0, example: 0 },
    color: { type: 'string', minLength: 1, maxLength: 30, example: '#2B2E33' },
    colorName: { type: 'string', minLength: 1, maxLength: 50, example: 'Mineral Gray' },
    vin: { type: 'string', minLength: 17, maxLength: 17, example: 'WBA8E9C50GK123456' },
    licensePlate: { type: 'string', minLength: 1, maxLength: 20, example: '123 TU 456' },
    engine: { type: 'string', minLength: 1, maxLength: 100, example: '2.0L Turbo Diesel' },
    status: { type: 'string', enum: ['active', 'maintenance', 'inactive'], default: 'active' },
    image: { type: 'string', nullable: true, maxLength: 512 },
    serviceInterval: { type: 'number', minimum: 0, default: 10000, description: 'Km between services' },
  },
};

const UpdateCarBody: OpenAPIV3.SchemaObject = {
  type: 'object',
  properties: {
    make: { type: 'string', minLength: 1, maxLength: 50 },
    model: { type: 'string', minLength: 1, maxLength: 50 },
    year: { type: 'integer', minimum: 1900, maximum: 2099 },
    fuelType: { type: 'string', enum: ['gasoline', 'diesel', 'electric', 'hybrid'] },
    transmission: { type: 'string', minLength: 1, maxLength: 30 },
    mileage: { type: 'number', minimum: 0 },
    color: { type: 'string', minLength: 1, maxLength: 30 },
    colorName: { type: 'string', minLength: 1, maxLength: 50 },
    vin: { type: 'string', minLength: 17, maxLength: 17 },
    licensePlate: { type: 'string', minLength: 1, maxLength: 20 },
    engine: { type: 'string', minLength: 1, maxLength: 100 },
    status: { type: 'string', enum: ['active', 'maintenance', 'inactive'] },
    image: { type: 'string', nullable: true, maxLength: 512 },
    serviceInterval: { type: 'number', minimum: 0 },
  },
};

// ─── Car Parts ─────────────────────────────────────────────────

const CarPartProfile: OpenAPIV3.SchemaObject = {
  type: 'object',
  required: ['id', 'carId', 'ownerId', 'partId', 'status', 'createdAt', 'updatedAt'],
  properties: {
    id: { type: 'string', description: 'Composite ID (carId:partId)', example: 'abc123:engine' },
    carId: { type: 'string', format: 'uuid', description: 'Parent car ID' },
    ownerId: { type: 'string', format: 'uuid', description: 'Owner user ID' },
    partId: {
      type: 'string',
      enum: ['engine', 'battery', 'alternator', 'radiator', 'air-filter', 'oil-filter', 'belts', 'transmission', 'front-left-brake', 'front-right-brake', 'rear-left-brake', 'rear-right-brake', 'front-left-suspension', 'front-right-suspension', 'rear-left-suspension', 'rear-right-suspension', 'front-left-tire', 'front-right-tire', 'rear-left-tire', 'rear-right-tire', 'exhaust', 'fuel-system', 'cooling', 'steering', 'headlights', 'tail-lights', 'body-front', 'body-rear', 'interior', 'electrical'],
      description: 'Part zone identifier',
    },
    status: {
      type: 'string',
      enum: ['original', 'replaced', 'serviced', 'worn', 'damaged'],
      description: 'Current status of the part',
    },
    replacedAt: { type: 'string', format: 'date-time', nullable: true, description: 'ISO date when replaced/serviced' },
    mileageAtReplacement: { type: 'number', nullable: true, description: 'Odometer reading at replacement', example: 45000 },
    notes: { type: 'string', nullable: true, description: 'Freeform notes', example: 'Changed during regular service' },
    createdAt: { type: 'string', format: 'date-time' },
    updatedAt: { type: 'string', format: 'date-time' },
  },
};

const UpsertCarPartBody: OpenAPIV3.SchemaObject = {
  type: 'object',
  required: ['status'],
  properties: {
    status: {
      type: 'string',
      enum: ['original', 'replaced', 'serviced', 'worn', 'damaged'],
      description: 'Part status to set',
    },
    replacedAt: { type: 'string', format: 'date-time', nullable: true, description: 'ISO date of replacement' },
    mileageAtReplacement: { type: 'number', minimum: 0, nullable: true, description: 'Odometer at replacement' },
    notes: { type: 'string', maxLength: 500, nullable: true, description: 'Optional notes' },
  },
};

// ─── Maintenance ─────────────────────────────────────────────

const MaintenanceProfile: OpenAPIV3.SchemaObject = {
  type: 'object',
  required: ['id', 'carId', 'ownerId', 'type', 'title', 'cost', 'date', 'parts', 'createdAt', 'updatedAt'],
  properties: {
    id: { type: 'string', format: 'uuid', description: 'Unique maintenance record identifier' },
    carId: { type: 'string', format: 'uuid', description: 'Parent car ID' },
    ownerId: { type: 'string', format: 'uuid', description: 'Owner user ID' },
    type: {
      type: 'string',
      enum: ['maintenance', 'repair', 'paint', 'accident', 'fuel', 'document', 'inspection', 'modification', 'tires', 'battery', 'electrical'],
      description: 'Type of maintenance event',
    },
    title: { type: 'string', example: 'Oil change', description: 'Short description of the service' },
    cost: { type: 'number', minimum: 0, example: 150, description: 'Cost of the service' },
    mileage: { type: 'number', nullable: true, example: 45000, description: 'Odometer reading at time of service' },
    date: { type: 'string', format: 'date-time', description: 'ISO date of the service event' },
    garage: { type: 'string', nullable: true, example: 'BMW Tunis', description: 'Service provider name' },
    category: { type: 'string', nullable: true, example: 'Routine', description: 'Optional grouping label' },
    notes: { type: 'string', nullable: true, description: 'Freeform notes' },
    parts: { type: 'array', items: { type: 'string' }, description: 'Array of part zone IDs affected by this service' },
    nextServiceMileage: { type: 'number', nullable: true, example: 55000, description: 'Odometer threshold for next service' },
    createdAt: { type: 'string', format: 'date-time' },
    updatedAt: { type: 'string', format: 'date-time' },
  },
};

const CreateMaintenanceBody: OpenAPIV3.SchemaObject = {
  type: 'object',
  required: ['type', 'title', 'cost'],
  properties: {
    type: {
      type: 'string',
      enum: ['maintenance', 'repair', 'paint', 'accident', 'fuel', 'document', 'inspection', 'modification', 'tires', 'battery', 'electrical'],
      description: 'Type of maintenance event',
    },
    title: { type: 'string', minLength: 1, maxLength: 200, example: 'Oil change', description: 'Short description' },
    cost: { type: 'number', minimum: 0, example: 150 },
    mileage: { type: 'number', minimum: 0, nullable: true, description: 'Odometer at time of service' },
    date: { type: 'string', format: 'date-time', description: 'ISO date; defaults to now' },
    garage: { type: 'string', maxLength: 100, nullable: true, description: 'Service provider name' },
    category: { type: 'string', maxLength: 50, nullable: true, description: 'Optional grouping label' },
    notes: { type: 'string', maxLength: 1000, nullable: true },
    parts: { type: 'array', items: { type: 'string' }, description: 'Part zone IDs affected' },
    nextServiceMileage: { type: 'number', minimum: 0, nullable: true, description: 'Next service odometer threshold' },
  },
};

const UpdateMaintenanceBody: OpenAPIV3.SchemaObject = {
  type: 'object',
  properties: {
    type: {
      type: 'string',
      enum: ['maintenance', 'repair', 'paint', 'accident', 'fuel', 'document', 'inspection', 'modification', 'tires', 'battery', 'electrical'],
    },
    title: { type: 'string', minLength: 1, maxLength: 200 },
    cost: { type: 'number', minimum: 0 },
    mileage: { type: 'number', minimum: 0, nullable: true },
    date: { type: 'string', format: 'date-time' },
    garage: { type: 'string', maxLength: 100, nullable: true },
    category: { type: 'string', maxLength: 50, nullable: true },
    notes: { type: 'string', maxLength: 1000, nullable: true },
    parts: { type: 'array', items: { type: 'string' } },
    nextServiceMileage: { type: 'number', minimum: 0, nullable: true },
  },
};

const VinDecodeResult: OpenAPIV3.SchemaObject = {
  type: 'object',
  properties: {
    vin: { type: 'string', example: 'WBA8E9C50GK123456' },
    make: { type: 'string', example: 'BMW' },
    model: { type: 'string', example: '328i' },
    year: { type: 'integer', example: 2016 },
    fuelType: { type: 'string', enum: ['gasoline', 'diesel', 'electric', 'hybrid'], example: 'gasoline' },
    fuelLabel: { type: 'string', example: 'Gasoline' },
    transmission: { type: 'string', example: 'Automatic' },
    bodyClass: { type: 'string', example: 'Sedan/Saloon' },
    engineCylinders: { type: 'string', example: '4' },
    engineHP: { type: 'string', example: '241' },
    plantCountry: { type: 'string', example: 'GERMANY' },
  },
};

// ─── Export ────────────────────────────────────────────────────────

/**
 * All reusable component schemas for the OpenAPI document.
 * Reference these in JSDoc annotations via $ref: '#/components/schemas/<Name>'.
 */
export const swaggerSchemas: Record<string, OpenAPIV3.SchemaObject> = {
  FieldIssue,
  ErrorResponse,
  UserPreferences,
  UserProfile,
  AuthTokens,
  AuthResult,
  HealthResponse,
  RegisterBody,
  LoginBody,
  RefreshBody,
  LogoutBody,
  ForgotPasswordBody,
  ResetPasswordBody,
  MessageResponse,
  CarProfile,
  CreateCarBody,
  UpdateCarBody,
  CarPartProfile,
  UpsertCarPartBody,
  MaintenanceProfile,
  CreateMaintenanceBody,
  UpdateMaintenanceBody,
  VinDecodeResult,
};
