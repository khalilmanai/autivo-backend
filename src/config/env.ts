import 'dotenv/config';

import { z } from 'zod';

const durationPattern = /^\d+([smhd])$/;

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),

  MONGODB_URI: z.string().min(1, 'MONGODB_URI is required'),
  MONGODB_TEST_URI: z.string().min(1).optional(),

  JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
  JWT_REFRESH_SECRET: z.string().min(32, 'JWT_REFRESH_SECRET must be at least 32 characters'),

  ACCESS_TOKEN_EXPIRATION: z
    .string()
    .regex(durationPattern, 'ACCESS_TOKEN_EXPIRATION must look like "15m", "12h", "7d"')
    .default('15m'),
  REFRESH_TOKEN_EXPIRATION: z
    .string()
    .regex(durationPattern, 'REFRESH_TOKEN_EXPIRATION must look like "30s", "12h", "7d"')
    .default('7d'),
  PASSWORD_RESET_TOKEN_EXPIRATION: z
    .string()
    .regex(durationPattern, 'PASSWORD_RESET_TOKEN_EXPIRATION must look like "10m", "1h"')
    .default('15m'),

  ARGON2_MEMORY_COST: z.coerce.number().int().min(1024).default(19456),
  ARGON2_TIME_COST: z.coerce.number().int().min(1).default(2),
  ARGON2_PARALLELISM: z.coerce.number().int().min(1).default(1),

  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(600_000),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(300),

  // Auth endpoints get a tighter budget than normal reads/writes.
  AUTH_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(900_000),
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(30),

  // `false` (default) ignores X-Forwarded-For; set to the number of trusted
  // proxies (usually 1) when deployed behind a reverse proxy.
  TRUST_PROXY: z.string().default('false'),

  // Comma-separated allowlist of browser origins, or `*` to reflect any
  // origin. Empty (the default) denies every cross-origin request — correct
  // for a mobile-only API, since the only legitimate browser client today is
  // Swagger, which is served from the same origin.
  CORS_ORIGIN: z.string().default(''),

  GOOGLE_CLIENT_ID: z.string().min(1).optional(),

  AUTO_DEV_API_KEY: z.string().min(1).optional(),
  AUTO_DEV_BASE_URL: z.string().url().default('https://api.auto.dev'),

  VEHDB_API_KEY: z.string().min(1).optional(),
  VEHDB_BASE_URL: z.string().url().default('https://api.vehdb.com/v1'),

  SWAGGER_ENABLED: z.enum(['true', 'false']).default('true'),
});

function parseTrustProxy(value: string): boolean | number {
  if (value === 'true') return true;
  if (value === 'false') return false;
  const hops = Number(value);
  return Number.isInteger(hops) && hops >= 0 ? hops : false;
}

/**
 * `*` → `true` (reflect the request origin), otherwise a comma-separated
 * allowlist. An empty value yields `false`, which makes `cors` attach no
 * CORS headers at all — the browser then refuses the cross-origin read.
 */
function parseCorsOrigins(value: string): boolean | string[] {
  const trimmed = value.trim();
  if (trimmed === '*') return true;
  const origins = trimmed
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  return origins.length > 0 ? origins : false;
}

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:');
  for (const issue of parsed.error.issues) {
    console.error(`  - ${issue.path.length > 0 ? issue.path.join('.') : '(root)'}: ${issue.message}`);
  }
  process.exit(1);
}

// A production deployment must say which browser origins may call it. `*`
// (or an unparseable value) is only tolerable during development, where there
// is no browser client to abuse.
if (parsed.data.NODE_ENV === 'production' && parseCorsOrigins(parsed.data.CORS_ORIGIN) === true) {
  console.error(
    'Invalid environment configuration:\n' +
      "  - CORS_ORIGIN: must list explicit origins in production (e.g. 'https://app.autivo.com'), not '*'",
  );
  process.exit(1);
}

export const env = {
  nodeEnv: parsed.data.NODE_ENV,
  isProduction: parsed.data.NODE_ENV === 'production',

  port: parsed.data.PORT,

  mongodbUri: parsed.data.MONGODB_URI,
  mongodbTestUri: parsed.data.MONGODB_TEST_URI,

  jwtAccessSecret: parsed.data.JWT_ACCESS_SECRET,
  jwtRefreshSecret: parsed.data.JWT_REFRESH_SECRET,

  accessTokenExpiration: parsed.data.ACCESS_TOKEN_EXPIRATION,
  refreshTokenExpiration: parsed.data.REFRESH_TOKEN_EXPIRATION,
  passwordResetTokenExpiration: parsed.data.PASSWORD_RESET_TOKEN_EXPIRATION,

  argon2: {
    memoryCost: parsed.data.ARGON2_MEMORY_COST,
    timeCost: parsed.data.ARGON2_TIME_COST,
    parallelism: parsed.data.ARGON2_PARALLELISM,
  },

  rateLimitWindowMs: parsed.data.RATE_LIMIT_WINDOW_MS,
  rateLimitMax: parsed.data.RATE_LIMIT_MAX,

  authRateLimitWindowMs: parsed.data.AUTH_RATE_LIMIT_WINDOW_MS,
  authRateLimitMax: parsed.data.AUTH_RATE_LIMIT_MAX,

  trustProxy: parseTrustProxy(parsed.data.TRUST_PROXY),

  corsOrigins: parseCorsOrigins(parsed.data.CORS_ORIGIN),

  googleClientId: parsed.data.GOOGLE_CLIENT_ID,

  autoDevApiKey: parsed.data.AUTO_DEV_API_KEY,
  autoDevBaseUrl: parsed.data.AUTO_DEV_BASE_URL,

  vehdbApiKey: parsed.data.VEHDB_API_KEY,
  vehdbBaseUrl: parsed.data.VEHDB_BASE_URL,

  swaggerEnabled: parsed.data.SWAGGER_ENABLED === 'true',
} as const;

export type AppEnv = typeof env;
