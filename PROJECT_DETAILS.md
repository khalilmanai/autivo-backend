# Autivo Backend — Complete Project Reference

> **Audience:** backend developers, reviewers, DevOps, product.
> **Scope:** every source file, test, configuration value, route, model, use case, integration, and known issue in the repository, as of **2026-11-28**.
> **Verification performed:** `npm run typecheck` clean; `npm test` → 15 files / 136 tests passing; Node v25.9.0, npm 11.4.2.
> **Companion documents:** `ARCHITECTURE.md` and `IMPLEMENTATION.md` describe the **original auth-only phase** and are now stale (see §17.1).

---

## Table of contents

1. [Executive summary](#1-executive-summary)
2. [Technology stack and versions](#2-technology-stack-and-versions)
3. [Repository inventory](#3-repository-inventory)
4. [Bootstrap and request lifecycle](#4-bootstrap-and-request-lifecycle)
5. [Configuration reference](#5-configuration-reference)
6. [Architecture: layers and dependency rules](#6-architecture-layers-and-dependency-rules)
7. [HTTP API surface](#7-http-api-surface)
8. [Shared kernel](#8-shared-kernel)
9. [Authentication module](#9-authentication-module)
10. [Users module](#10-users-module)
11. [Cars module — domain](#11-cars-module--domain)
12. [Cars module — application](#12-cars-module--application)
13. [Cars module — infrastructure](#13-cars-module--infrastructure)
14. [Cars module — presentation](#14-cars-module--presentation)
15. [Data model and indexes](#15-data-model-and-indexes)
16. [Testing](#16-testing)
17. [Architecture review and known issues](#17-architecture-review-and-known-issues)
18. [Operations and deployment gaps](#18-operations-and-deployment-gaps)
19. [Appendix A — full file inventory with line counts](#appendix-a--full-file-inventory-with-line-counts)
20. [Appendix B — error code catalog](#appendix-b--error-code-catalog)
21. [Appendix C — dead code and inconsistencies](#appendix-c--dead-code-and-inconsistencies)

---

## 1. Executive summary

Autivo Backend is a **TypeScript/Node.js modular monolith** for a vehicle/fleet-management product (Tunisian market first: `TND` currency, `fr`/`ar`/`en` languages, Unicode name support). It exposes a versioned REST API (`/api/v1`) with:

- **8 authentication endpoints** (register, login, Google sign-in, `/me`, refresh, logout, forgot/reset password).
- **7 user-self-service endpoints** (profile, avatar upload/removal, preferences, email, password).
- **24 car-domain endpoints** (7 cars, 4 part statuses, 5 maintenance, 7 vehicle catalog, plus the VIN decode route registered directly in the app router).
- **1 health endpoint** and optional Swagger UI (`/docs`, `/docs-json`).

Internally it follows a **DDD / Clean Architecture-inspired layout**: `domain` (entities, value objects, repository/service ports) → `application` (use cases, DTOs, Zod schemas) → `infrastructure` (Mongoose models, repositories, external HTTP clients, argon2/JWT/Google) → `presentation` (controllers, routes, validators). Wiring is manual constructor injection in a single composition root, `src/app/container.ts`.

**Scale of the codebase:** 133 TypeScript source files (9,162 physical lines / 8,266 nonblank), 18 test files (2,173 physical lines / 1,832 nonblank), 40 HTTP routes, 24 environment variables, 8 Mongoose collections.

**Maturity:** the auth subsystem is production-conscious (hashed/rotated refresh tokens, reuse detection, timing equalization, anti-enumeration). The newer car/user modules are functionally complete but show **architecture drift** (layer violations, inconsistent validation, non-atomic multi-step operations, scattered authorization) documented in §17.

---

## 2. Technology stack and versions

Installed versions (`npm ls --depth=0`), declared in `package.json` with caret ranges:

| Concern | Package | Installed |
|---|---|---|
| Runtime | Node.js | v25.9.0 |
| Language | TypeScript | 7.0.2 |
| Dev runner | `tsx` | 4.23.12 |
| HTTP | `express` | 5.2.1 |
| Security headers | `helmet` | 8.3.0 |
| CORS | `cors` | 2.8.6 |
| Logging (HTTP) | `morgan` | 1.11.0 |
| DB ODM | `mongoose` | 9.9.3 |
| Validation | `zod` | 4.4.3 |
| Password hashing | `argon2` | 0.45.1 (argon2id) |
| Access/refresh JWT | `jsonwebtoken` | 9.0.3 (HS256) |
| Google ID token verification | `google-auth-library` | 11.0.2 |
| Rate limiting | `express-rate-limit` | 8.6.2 |
| File uploads | `multer` | 2.2.0 (disk storage) |
| Environment | `dotenv` | 17.4.2 |
| API docs | `swagger-jsdoc` / `swagger-ui-express` | 6.3.0 / 5.0.1 |
| Testing | `vitest` / `supertest` | 4.1.11 / 7.2.2 |
| Formatting / lint | `prettier` / `eslint` | 3.9.6 / 10.9.0 (no config file present) |
| Unused | `cookie-parser` 1.4.7 (+ `@types/cookie-parser`) | declared and installed, never imported |

**Scripts** (`package.json:7-14`): `dev` = `tsx watch src/app/server.ts`; `build` = `tsc -p tsconfig.build.json`; `start` = `node dist/app/server.js`; `typecheck` = `tsc --noEmit`; `test` = `vitest run`; `test:watch` = `vitest`.

**TypeScript config:** `tsconfig.json` — ES2022 target/lib, `NodeNext` module & resolution, `strict`, `noEmit`, `esModuleInterop`, `skipLibCheck`, `forceConsistentCasingInFileNames`, `resolveJsonModule`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`; includes `src`, `tests`, `vitest.config.ts`. `tsconfig.build.json` overrides `noEmit:false`, `rootDir:src`, `outDir:dist`, `sourceMap:true`, includes only `src`.

**Vitest config:** node environment, `tests/**/*.test.ts`, setup file `tests/setup/vitest.setup.ts`, 30 s test/hook timeout, `fileParallelism:false` because integration tests share one Mongo database.

---

## 3. Repository inventory

Root files: `.env` (gitignored, real secrets), `.env.example`, `.gitignore`, `ARCHITECTURE.md`, `IMPLEMENTATION.md`, `package.json`, `package-lock.json`, `tsconfig.json`, `tsconfig.build.json`, `vitest.config.ts`, `typecheck-output.txt` (**stale UTF-16 log from an earlier broken build**), `dist/` (stale build, 130 JS files, newest 2026-09-30), `node_modules/`, `src/`, `tests/`.

Source tree (file counts per area):

```
src/                         133 files, 9,162 physical / 8,266 nonblank lines
├── app/                       4 files  (app, routes, container, server)
├── config/                    4 files  (env, database, swagger/index, swagger/schemas)
├── infrastructure/            5 files  (logger, 4 security services)
├── modules/
│   ├── auth/                 19 files  (domain 3, application 9, infrastructure 4, presentation 3)
│   ├── users/                16 files  (domain 3, application 7, infrastructure 3, presentation 3)
│   └── cars/                 66 files  (domain 14, application 21, infrastructure 18, presentation 13)
├── shared/                   19 files  (errors 3, middleware 6, security 2, storage 1, types 2, utils 4, validation 1)
tests/                        18 files, 2,173 physical / 1,832 nonblank lines
├── setup/                     2 files
├── unit/                      9 files
└── integration/               7 files (6 suites + helpers.ts)
```

Full per-file line counts are in [Appendix A](#appendix-a--full-file-inventory-with-line-counts).

---

## 4. Bootstrap and request lifecycle

### 4.1 Boot sequence — `src/app/server.ts` (35 physical lines)

1. `bootstrap()` calls `connectDatabase(env.mongodbUri)`.
2. `connectDatabase` (`src/config/database.ts`, 30 lines) does `mongoose.connect`, logs `MongoDB connected [db=<name>]`, then calls internal `dropLegacyCarIndex()` which attempts `mongoose.connection.collection('cars').dropIndex('vin_1_ownerId_1')` and silently ignores failure. Connection errors are logged and rethrown.
3. `buildContainer()` constructs every service, repository, use case, controller, and middleware.
4. `createApp(container)` builds the Express app.
5. `app.listen(env.port)` logs the listening URL.
6. `SIGINT` / `SIGTERM` → log signal → `server.close(() => undefined)` → `await disconnectDatabase()` → `process.exit(0)`. `disconnectDatabase()` is guarded by `mongoose.connection.readyState !== 0`.
7. Any bootstrap rejection is logged and exits with code 1.

### 4.2 Middleware pipeline — `src/app/app.ts` (63 physical lines), in order

| # | Middleware | Notes |
|---|---|---|
| 1 | `app.disable('x-powered-by')` | Removes technology fingerprinting. |
| 2 | `app.set('trust proxy', env.trustProxy)` | `false` default ignores `X-Forwarded-For`; set to proxy hop count in production. |
| 3 | `helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } })` | Allows cross-origin media loading. |
| 4 | `cors({ origin: env.corsOrigins })` | `false` = no headers, `true` = reflect any origin, array = allowlist. |
| 5 | `express.json({ limit: '16kb' })` | Malformed JSON → `400 MALFORMED_JSON`. |
| 6 | `express.urlencoded({ extended: true })` | Form posts. |
| 7 | `express.static('public')` | Relative to `process.cwd()`. |
| 8 | `app.use('/images', express.static(MEDIA_ROOT, { maxAge:'7d', index:false, fallthrough:true }))` | Serves uploaded avatars/car photos from `<cwd>/images`. |
| 9 | `morgan('dev', { skip: () => env.nodeEnv === 'test' })` | Dev request logging. |
| 10 | `app.use('/api/v1', buildApiRouter(container))` | Versioned API. |
| 11 | `setupSwagger(app)` if `SWAGGER_ENABLED=true` | Mounts `/docs`, `/docs-json`. |
| 12 | `notFoundMiddleware` → `404 ROUTE_NOT_FOUND` | Terminal fallback. |
| 13 | `errorHandlerMiddleware` | Terminal centralized error mapping. |

### 4.3 Router mounting — `src/app/routes.ts` (114 physical lines)

`buildApiRouter(container)` creates one `Router()` and mounts in this exact order:

1. `GET /health` (lines 16-44) — inline handler with Swagger JSDoc; returns `sendSuccess(res, { status:'up', service:'autivo-backend', timestamp: new Date().toISOString() })`. Liveness only; **does not check Mongo**.
2. `/auth` (47-54) → `buildAuthRouter({ controller: container.authController, authenticate: container.authenticate, rateLimiter: container.authRateLimiter })`.
3. `/users` (57-64) → `buildUserRouter({ controller: container.userController, authenticate: container.authenticate, rateLimiter: container.writeRateLimiter })`.
4. `POST /cars/decode-vin` (67-72) → `container.authenticate`, `container.writeRateLimiter`, `asyncHandler(container.vinDecodeController.decode)`. Registered **before** `/cars/:id` so the literal path is not swallowed by the parameter route. There is **no Zod validator** on this route.
5. `/cars` (75-82) → `buildCarRouter({ controller, authenticate, rateLimiter: writeRateLimiter })`.
6. `/cars/:carId/parts` (85-92) → `buildCarPartRouter({ controller, authenticate, rateLimiter: writeRateLimiter })`; router built with `{ mergeParams: true }`.
7. `/cars/:carId/maintenance` (95-102) → `buildMaintenanceRouter({ controller, authenticate, rateLimiter: writeRateLimiter })`; also `mergeParams: true`.
8. `/vehicles` (105-111) → `buildVehicleCatalogRouter({ controller: container.vehicleCatalogController, authenticate: container.authenticate })` — **no rate limiter**.

`buildApiRouter` returns the router at line 113. The VIN comment at line 66 documents the ordering constraint.

### 4.4 Composition root — `src/app/container.ts` (251 physical lines)

`buildContainer()` (line 62) is the only place concrete implementations are constructed. TTLs are derived first with `parseDurationSeconds` for access (default `15m` → 900 s), refresh (`7d`), and reset (`15m`) tokens.

- **Security services**: `ArgonPasswordHasher`, `JwtAccessTokenService`, `JwtRefreshTokenService`, and `GoogleTokenVerifierImpl` only when `env.googleClientId` is set (otherwise `null` and a warning at line 178).
- **Persistence**: `MongoUserRepository`, `MongoRefreshTokenRepository`, `MongoPasswordResetTokenRepository`, `MongoCarRepository`, `MongoCarPartRepository`, `MongoMaintenanceRepository`, `NhtsaVehicleCatalogService`, and `MongoVehicleConfigRepository(nhtsaVehicleCatalog)`.
- **Use cases**: 5 users; 5 cars + `DecodeVinUseCase`; 4 car-part; 5 maintenance; 7 auth + `AuthTokenIssuer`. VIN providers are ordered `AutoDevVinDecoder` first (only if `AUTO_DEV_API_KEY` is set), then `NhtsaVinDecoder`; `VinService` filters providers by `isAvailable()`. `VehdbCatalogService` is created only when `VEHDB_API_KEY` is set.
- **Reset-token delivery**: `ForgotPasswordUseCase` receives an `onResetTokenIssued` sink that logs `[dev-only] Password reset token issued for <email>` with `{ token, expiresAt }` via `logger.debug` only when `!env.isProduction`; there is no production email/SMS transport.
- **Controllers**: `AuthController`, `UserController`, `CarController`, `CarPartController`, `MaintenanceController`, `VinDecodeController`, `VehicleCatalogController`.
- **Middleware**: `makeAuthenticateMiddleware({ accessTokenService, userRepository })`, `createRateLimiter(authRateLimitWindowMs, authRateLimitMax)` (900,000 ms / 30), and `createRateLimiter(rateLimitWindowMs, rateLimitMax)` (600,000 ms / 300).
- **Returned `Container` keys** (lines 237-248): `authController`, `userController`, `carController`, `carPartController`, `maintenanceController`, `vinDecodeController`, `vehicleCatalogController`, `authenticate`, `authRateLimiter`, `writeRateLimiter`. `export type Container = ReturnType<typeof buildContainer>` (line 251).

There are no per-module builder functions; this single object is passed to `createApp`.

### 4.5 Typical authenticated request

```
Express pipeline
 → rate limiter (write routes) / authenticate (protected routes)
 → validate({ body|params }) — Zod safeParse, normalized data replaces req[key]
 → asyncHandler(controller) — thin adapter calls use case
 → use case → repository port / domain entity / injected service
 → sendSuccess(res, data, status)
 ↘ thrown AppError / Mongoose error / SyntaxError → errorHandlerMiddleware
```

`authenticate` (`shared/middleware/authenticate.middleware.ts`, 48 physical lines): parses `Bearer <token>` → `accessTokenService.verify` → `userRepository.findById(claims.sub)` (fresh DB load; `401 USER_NOT_FOUND` if missing) → checks `isActive` (`403 ACCOUNT_INACTIVE`) → attaches `req.user = { id, email }`.

---

## 5. Configuration reference

`src/config/env.ts` (148 physical lines) validates `process.env` once at import via Zod and exports a frozen-shaped `env` object. Invalid config prints every issue and calls `process.exit(1)`; production also refuses `CORS_ORIGIN=*`.

| Variable | Rule | Default | Exported as |
|---|---|---|---|
| `NODE_ENV` | enum `development\|test\|production` | `development` | `nodeEnv`, `isProduction` |
| `PORT` | coerce int > 0 | `5000` | `port` |
| `MONGODB_URI` | required non-empty | — | `mongodbUri` |
| `MONGODB_TEST_URI` | optional non-empty | — | `mongodbTestUri` |
| `JWT_ACCESS_SECRET` | min 32 chars | — | `jwtAccessSecret` |
| `JWT_REFRESH_SECRET` | min 32 chars | — | `jwtRefreshSecret` |
| `ACCESS_TOKEN_EXPIRATION` | `/^\d+([smhd])$/` | `15m` | `accessTokenExpiration` |
| `REFRESH_TOKEN_EXPIRATION` | same | `7d` | `refreshTokenExpiration` |
| `PASSWORD_RESET_TOKEN_EXPIRATION` | same | `15m` | `passwordResetTokenExpiration` |
| `ARGON2_MEMORY_COST` | int ≥ 1024 | `19456` | `argon2.memoryCost` |
| `ARGON2_TIME_COST` | int ≥ 1 | `2` | `argon2.timeCost` |
| `ARGON2_PARALLELISM` | int ≥ 1 | `1` | `argon2.parallelism` |
| `RATE_LIMIT_WINDOW_MS` | int > 0 | `600000` | `rateLimitWindowMs` |
| `RATE_LIMIT_MAX` | int > 0 | `300` | `rateLimitMax` |
| `AUTH_RATE_LIMIT_WINDOW_MS` | int > 0 | `900000` | `authRateLimitWindowMs` |
| `AUTH_RATE_LIMIT_MAX` | int > 0 | `30` | `authRateLimitMax` |
| `TRUST_PROXY` | `'true'`, `'false'`, or hop count | `false` | `trustProxy` |
| `CORS_ORIGIN` | comma-separated origins, `*`, or empty | `''` | `corsOrigins` (`false` when empty) |
| `GOOGLE_CLIENT_ID` | optional non-empty | — | `googleClientId` |
| `AUTO_DEV_API_KEY` | optional non-empty | — | `autoDevApiKey` |
| `AUTO_DEV_BASE_URL` | URL | `https://api.auto.dev` | `autoDevBaseUrl` |
| `VEHDB_API_KEY` | optional non-empty | — | `vehdbApiKey` |
| `VEHDB_BASE_URL` | URL | `https://api.vehdb.com/v1` | `vehdbBaseUrl` |
| `SWAGGER_ENABLED` | `'true'\|'false'` | `'true'` | `swaggerEnabled` |

Notes:
- `.env.example` (53 lines) documents 17 variables as active entries and 4 more as commented examples; it omits `PASSWORD_RESET_TOKEN_EXPIRATION`, `AUTO_DEV_BASE_URL`, and `VEHDB_BASE_URL` entirely, sets `RATE_LIMIT_MAX=100` vs the env default `300`, and leaves `SWAGGER_ENABLED`, `GOOGLE_CLIENT_ID`, `AUTO_DEV_API_KEY`, and `VEHDB_API_KEY` commented out.
- `parseDurationSeconds` (`shared/utils/duration.util.ts`) converts `15m`/`7d` etc. to seconds in the container; application code receives numbers.
- Tests pin all required values before any source import (`tests/setup/vitest.setup.ts`), force `MONGODB_URI` to `autivo_test`, and use cheap argon2 params (`4096/1/1`).

---

## 6. Architecture: layers and dependency rules

### 6.1 Intended rules (from `ARCHITECTURE.md`)

1. Domain imports no framework (Express/Mongoose/JWT/argon2) — only contracts it owns and `AppError`.
2. Controllers are thin: parse → use case → envelope, no business branching.
3. Use cases own orchestration (validation, uniqueness, hashing, token issuance).
4. Repositories are interfaces; Mongo details stay behind infrastructure implementations.
5. Mongoose models never leave their module's infrastructure folder.
6. Manual constructor injection, assembled only in `container.ts`.
7. Cross-module access only via public contracts (e.g. auth uses `UserRepository` from users).
8. Business logic runs without Mongo (unit tests inject fakes).

### 6.2 Actual layering

```
presentation (controllers, routes, Zod validators)
      ↓ calls
application (use cases, DTOs, services, Zod schemas)
      ↓ depends on
domain (entities, VOs, repository/service ports)   +   shared kernel (errors, middleware, utils, ports)
      ↑ implemented by
infrastructure (Mongoose models/repos/mappers, argon2, JWT, Google, NHTSA/AutoDev/VehDB HTTP clients, local media storage)
```

`container.ts` (251 physical lines, 56 imports) is the sole composition root: it builds all concrete instances and returns `{ authController, userController, carController, carPartController, maintenanceController, vinDecodeController, vehicleCatalogController, authenticate, authRateLimiter, writeRateLimiter }`. Two IP-keyed rate limiters are created: an auth bucket (900,000 ms / 30 req) and a general write bucket (600,000 ms / 300 req); both are skipped when `NODE_ENV === 'test'`.

### 6.3 Observed deviations (details in §17)

- `application/use-cases/decode-vin.use-case.ts:2` imports concrete infrastructure `VinService`, ignoring the unused domain port `VinDecoderService`.
- `cars/presentation/controllers/vehicle-catalog.controller.ts` imports concrete `VehdbCatalogService` and calls `VehicleConfigRepository` directly with no use cases.
- `cars/infrastructure/repositories/mongo-vehicle-config.repository.ts` injects the external `VehicleCatalogProvider` into a persistence adapter.
- `cars/presentation/controllers/car.controller.ts` owns media file lifecycle; `user.controller.ts` does the same for avatars.
- Domain/application error classes embed HTTP status codes (`AppError(..., 422, ...)`).
- `env.ts` calls `process.exit` at import time.

---

## 7. HTTP API surface

All routes are under `/api/v1`. `authenticate` = `makeAuthenticateMiddleware` from shared; `validate` = Zod middleware; `asyncHandler` wraps every controller. Write routes additionally use `writeRateLimiter`; all auth mutations use `authRateLimiter`. No route uses a Zod query schema for `GET /vehicles/*`.

### 7.1 Auth — `modules/auth/presentation/routes/auth.routes.ts` (527 physical lines)

| Method | Path | Chain | Success |
|---|---|---|---|
| POST | `/auth/register` | limiter → validate(body) → controller | `201 { user, tokens }` |
| POST | `/auth/login` | limiter → validate(body) → controller | `200 { user, tokens }` |
| GET | `/auth/me` | authenticate → controller | `200 { user }` |
| POST | `/auth/refresh` | limiter → validate(body) → controller | `200 { tokens }` |
| POST | `/auth/logout` | limiter → validate(body optional) → controller | `200 { message }` |
| POST | `/auth/forgot-password` | limiter → validate(body) → controller | `200 { message }` (identical for unknown email) |
| POST | `/auth/reset-password` | limiter → validate(body) → controller | `200 { message }` |
| POST | `/auth/google` | limiter → validate(body) → controller | `200 { user, tokens }` |

### 7.2 Users — `modules/users/presentation/routes/user.routes.ts` (364 physical lines)

| Method | Path | Chain |
|---|---|---|
| GET | `/users/me` | authenticate |
| PATCH | `/users/me` | authenticate → limiter → validate(updateProfileSchema) |
| POST | `/users/me/avatar` | authenticate → limiter → multer `avatar` |
| DELETE | `/users/me/avatar` | authenticate → limiter |
| PATCH | `/users/me/preferences` | authenticate → limiter → validate(updatePreferencesSchema) |
| PUT | `/users/me/email` | authenticate → limiter → validate(changeEmailSchema) |
| PUT | `/users/me/password` | authenticate → limiter → validate(changePasswordSchema) |

### 7.3 Cars — `modules/cars/presentation/routes/car.routes.ts` (314 physical lines)

| Method | Path | Chain |
|---|---|---|
| POST | `/cars` | authenticate → limiter → validate(createCarSchema) |
| GET | `/cars` | authenticate (no pagination) |
| POST | `/cars/:id/image` | authenticate → limiter → multer `image` → controller |
| DELETE | `/cars/:id/image` | authenticate → limiter |
| GET | `/cars/:id` | authenticate |
| PATCH | `/cars/:id` | authenticate → limiter → validate(updateCarSchema) |
| DELETE | `/cars/:id` | authenticate → limiter |

### 7.4 Car parts — `modules/cars/presentation/routes/car-part.routes.ts` (231 physical lines), mounted at `/cars/:carId/parts`

| Method | Path | Chain |
|---|---|---|
| GET | `/cars/:carId/parts` | authenticate |
| GET | `/cars/:carId/parts/:partId` | authenticate → validate(params) |
| PUT | `/cars/:carId/parts/:partId` | authenticate → limiter → validate(params + body) |
| DELETE | `/cars/:carId/parts/:partId` | authenticate → limiter → validate(params) |

30 valid part IDs: engine, battery, alternator, radiator, air-filter, oil-filter, belts, transmission, front-left-brake, front-right-brake, rear-left-brake, rear-right-brake, front-left-suspension, front-right-suspension, rear-left-suspension, rear-right-suspension, front-left-tire, front-right-tire, rear-left-tire, rear-right-tire, exhaust, fuel-system, cooling, steering, headlights, tail-lights, body-front, body-rear, interior, electrical.

### 7.5 Maintenance — `modules/cars/presentation/routes/maintenance.routes.ts` (272 physical lines), mounted at `/cars/:carId/maintenance`

| Method | Path | Chain |
|---|---|---|
| GET | `/cars/:carId/maintenance` | authenticate |
| POST | `/cars/:carId/maintenance` | authenticate → limiter → validate(createMaintenanceSchema) |
| GET | `/cars/:carId/maintenance/:id` | authenticate |
| PATCH | `/cars/:carId/maintenance/:id` | authenticate → limiter → validate(updateMaintenanceSchema) |
| DELETE | `/cars/:carId/maintenance/:id` | authenticate → limiter |

### 7.6 Vehicle catalog — `modules/cars/presentation/routes/vehicle-catalog.routes.ts` (24 physical lines), mounted at `/vehicles`

All `GET` + `authenticate`, no rate limiter, no query validation: `/makes`, `/models` (`?make`), `/years` (`?make&model`), `/configurations` (`?make&model&year`), `/engines`, `/transmissions`, `/specs` (`?make&model?&year?`).

### 7.7 VIN decode — important routing discrepancy

- **Live route:** `POST /cars/decode-vin` registered directly in `app/routes.ts:67-72`; controller reads `req.body.vin` or `req.params.vin`; **no Zod validation**.
- **Dead route file:** `modules/cars/presentation/routes/vin-decode.routes.ts` (67 physical lines) defines `GET /decode-vin/:vin` with authenticate + limiter but is **never imported or mounted**. Its Swagger JSDoc is still picked up by the swagger-jsdoc glob, so `/docs` advertises a `GET` endpoint that does not exist while the real `POST` is undocumented.

### 7.8 Documentation

Swagger UI at `/docs`, raw spec at `/docs-json`, enabled by `SWAGGER_ENABLED` (default `true`). `config/swagger/index.ts` (126 physical lines) builds an OpenAPI 3.0.3 doc from JSDoc in `./src/app/routes.ts` and `./src/modules/*/presentation/routes/*.ts`, merges 23 reusable schemas from `config/swagger/schemas.ts` (584 physical lines), declares `bearerAuth`, and enables `persistAuthorization`, `displayRequestDuration`, `filter`, and `tryItOutEnabled`. The 23 component schemas are `FieldIssue`, `ErrorResponse`, `UserPreferences`, `UserProfile`, `AuthTokens`, `AuthResult`, `HealthResponse`, `RegisterBody`, `LoginBody`, `RefreshBody`, `LogoutBody`, `ForgotPasswordBody`, `ResetPasswordBody`, `MessageResponse`, `CarProfile`, `CreateCarBody`, `UpdateCarBody`, `CarPartProfile`, `UpsertCarPartBody`, `MaintenanceProfile`, `CreateMaintenanceBody`, `UpdateMaintenanceBody`, and `VinDecodeResult`.

---

## 8. Shared kernel

### 8.0 File inventory (19 source files)

All paths are relative to `src/`; line counts are physical.

| Area | File | Lines | Key exports / behavior |
|---|---|---:|---|
| errors | `shared/errors/app-error.ts` | 24 | `FieldIssue`, `AppError` (`statusCode`, `code`, `details`, `name = new.target.name`, `Error.captureStackTrace`) |
| errors | `shared/errors/common-errors.ts` | 31 | `ValidationError` 422/`VALIDATION_ERROR`, `UnauthorizedError` 401/`UNAUTHORIZED`, `ForbiddenError` 403/`FORBIDDEN`, `NotFoundError` 404/`NOT_FOUND`, `ConflictError` 409/`CONFLICT` |
| errors | `shared/errors/index.ts` | 8 | re-exports the above |
| middleware | `shared/middleware/authenticate.middleware.ts` | 48 | `makeAuthenticateMiddleware` |
| middleware | `shared/middleware/error-handler.middleware.ts` | 45 | `errorHandlerMiddleware` |
| middleware | `shared/middleware/not-found.middleware.ts` | 11 | `notFoundMiddleware` |
| middleware | `shared/middleware/rate-limit.middleware.ts` | 22 | `createRateLimiter` |
| middleware | `shared/middleware/upload.middleware.ts` | 60 | `uploadAvatarImage`, `uploadCarImage` |
| middleware | `shared/middleware/validate.middleware.ts` | 42 | `validate` |
| security ports | `shared/security/google-token-verifier.port.ts` | 16 | `GoogleTokenVerifier`, `GoogleProfile` |
| security ports | `shared/security/password-hasher.port.ts` | 9 | `PasswordHasher` |
| storage | `shared/storage/local-media.storage.ts` | 56 | `MEDIA_ROOT`, `PUBLIC_MEDIA_PREFIX`, `MEDIA_FOLDERS`, `mediaDirectory`, `publicMediaPath`, `ensureMediaDirectories`, `deleteLocalMedia` |
| types | `shared/types/authenticated-user.type.ts` | 4 | `AuthenticatedUser { id, email }` |
| types | `shared/types/express.d.ts` | 11 | Express `Request.user?: AuthenticatedUser` augmentation |
| utils | `shared/utils/api-response.util.ts` | 30 | `ApiErrorBody`, `sendSuccess`, `sendError` |
| utils | `shared/utils/async-handler.util.ts` | 9 | `asyncHandler` |
| utils | `shared/utils/crypto.util.ts` | 11 | `generateOpaqueToken`, `sha256Hex` |
| utils | `shared/utils/duration.util.ts` | 14 | `parseDurationSeconds` |
| validation | `shared/validation/primitives.ts` | 27 | `emailSchema`, `strongPasswordSchema`, `personNameSchema` |

`src/infrastructure/` adds 5 files used cross-cuttingly: `logging/logger.ts` (50), `security/argon-password-hasher.ts` (25), `security/google-token-verifier.ts` (45), `security/jwt-access-token.service.ts` (55), `security/jwt-refresh-token.service.ts` (69) — detailed in §8.4.

### 8.1 Errors — `shared/errors/`

`AppError(message, statusCode, code, details?)` carries HTTP status, stable machine code, and optional `FieldIssue[]`; sets `name = new.target.name` and captures a clean stack via `Error.captureStackTrace?.(this, new.target)`. `common-errors.ts` subclasses and defaults:

| Class | Status | Default code | Default message | Custom code? |
|---|---:|---|---|---|
| `ValidationError` | 422 | `VALIDATION_ERROR` | `The submitted data is invalid` | no (always default code) |
| `UnauthorizedError` | 401 | `UNAUTHORIZED` | `Authentication failed` | yes |
| `ForbiddenError` | 403 | `FORBIDDEN` | `You do not have permission to perform this action` | yes |
| `NotFoundError` | 404 | `NOT_FOUND` | `Resource not found` | yes |
| `ConflictError` | 409 | `CONFLICT` | `Resource conflict` | yes |

`index.ts` re-exports. Application code frequently calls these with custom codes (`INVALID_CREDENTIALS`, `EMAIL_ALREADY_EXISTS`, `CAR_NOT_FOUND`, …) so the HTTP status lives in the domain/application error, not at the boundary (see §17.4).

### 8.2 Middleware — `shared/middleware/`

- **validate** (`validate({ body?, query?, params? })`, 42 lines): loops `['body','query','params']`; `safeParse` failure throws `ValidationError('The submitted data is invalid', details)` with `field = issue.path.join('.') || key`; success does `Object.assign(req, { [key]: result.data })`. This **replaces** the whole request part — important defect interaction with `carPartIdParamSchema` (§17.6).
- **authenticate** (`makeAuthenticateMiddleware({ accessTokenService, userRepository })`, 48 lines): missing/non-`Bearer ` header → `401 AUTHENTICATION_REQUIRED` with message `Authentication required. Provide a Bearer access token.`; verify failure propagates; missing user → `401 USER_NOT_FOUND`; inactive user → `403 ACCOUNT_INACTIVE` (`This account has been deactivated`); success attaches `req.user = { id: user.id, email: user.email }`.
- **error-handler** (`errorHandlerMiddleware`, 45 lines): `AppError` → its status/code (logs only when status ≥ 500); `SyntaxError` with `body` → `400 MALFORMED_JSON` / `Request body contains malformed JSON`; Mongoose `CastError` → `422 INVALID_FIELD_VALUE` / `One or more fields contain invalid values` with `{ field, message: 'Invalid value for <field>' }`; Mongoose `ValidationError` → `422 INVALID_FIELD_VALUE` with one detail per `errors` entry; anything else → logged `500 INTERNAL_SERVER_ERROR` / `Something went wrong. Please try again later.`
- **not-found** (`notFoundMiddleware`, 11 lines): `404 ROUTE_NOT_FOUND` with `Route <METHOD> <url> was not found`.
- **rate-limit** (`createRateLimiter(windowMs,max)`, 22 lines): `express-rate-limit` with `limit:max`, `standardHeaders:'draft-7'`, `legacyHeaders:false`, `skip: () => env.nodeEnv === 'test'`, and handler `429 RATE_LIMIT_EXCEEDED` / `Too many requests from this address. Please slow down and try again later.`
- **upload** (`upload.middleware.ts`, 60 lines): `multer.diskStorage`, `mkdirSync(directory,{recursive:true})`, `MAX_FILE_BYTES = 5 * 1024 * 1024`, `limits: { fileSize, files: 1 }`; MIME map `image/jpeg→.jpg`, `image/png→.png`, `image/webp→.webp`; filename `${randomUUID()}${extension ?? ''}`; unsupported type → `ValidationError('Unsupported image format', [{ field:'file', message:'Upload a JPEG, PNG or WebP image' }])`; exports `uploadAvatarImage = single('avatar')` and `uploadCarImage = single('image')`.

### 8.3 Utilities and primitives

- `api-response.util.ts` (30 lines): `sendSuccess(res,data,status=200)` → `{ success:true, data }`; `sendError(res,status,code,message,details?)` → `{ success:false, error:{ code, message, details? } }`; `details` omitted when undefined or empty.
- `async-handler.util.ts` (9 lines): wraps async handlers and forwards rejections to `next(error)`.
- `crypto.util.ts` (11 lines): `generateOpaqueToken(byteLength = 48)` → `randomBytes(...).toString('base64url')`; `sha256Hex(value)` → SHA-256 hex digest.
- `duration.util.ts` (14 lines): `parseDurationSeconds` accepts `\d+[smhd]` and returns seconds.
- `validation/primitives.ts` (27 lines): `emailSchema` (trim, lowercase, 5–254, `.email('Please provide a valid email address')`); `strongPasswordSchema` (8–128 with per-rule messages for lowercase/uppercase/digit/special); `personNameSchema(label)` (trim, 2–40, `/^[\p{L}][\p{L}\p{M}'’. -]*$/u` with `${label} contains invalid characters`).
- `types/express.d.ts` (11 lines): augments Express `Request` with `user?: AuthenticatedUser { id, email }`.
- `storage/local-media.storage.ts` (56 lines): `MEDIA_ROOT = path.resolve(process.cwd(),'images')`, `PUBLIC_MEDIA_PREFIX = '/images'`, `MEDIA_FOLDERS = { avatars:'avatars', cars:'cars' }`; `publicMediaPath(folder,filename)`; `ensureMediaDirectories()` creates both folders (never called at boot); `deleteLocalMedia(publicPath)` ignores non-`/images/` paths and any target escaping `MEDIA_ROOT`, swallows `unlink` errors.

### 8.4 Cross-cutting security implementations — `src/infrastructure/security/`

- `logging/logger.ts` (50 lines): zero-dependency console logger; `debug` suppressed when `NODE_ENV === 'production'`; lines formatted `[ISO] [LEVEL] message {json meta}`; `error(message, error?)` appends `Error.stack`.
- `security/argon-password-hasher.ts` (25 lines): `argon2id` with `env.argon2.{memoryCost,timeCost,parallelism}`; `verify` returns `false` on malformed stored hashes instead of throwing.
- `security/jwt-access-token.service.ts` (55 lines): exports `JWT_ISSUER = 'autivo-api'` and `JWT_AUDIENCE = 'autivo-clients'`; HS256, strict `algorithms:['HS256']`, enforces audience/issuer, re-validates `sub`/`email`, maps `TokenExpiredError` → `401 ACCESS_TOKEN_EXPIRED` (`Access token has expired`), others → `401 INVALID_ACCESS_TOKEN` (`Invalid access token`).
- `security/jwt-refresh-token.service.ts` (69 lines): separate secret, `jti = randomUUID()`, HS256 with same issuer/audience, `expiresAt = new Date(Date.now() + ttlSeconds * 1000)`; maps expiry → `401 EXPIRED_REFRESH_TOKEN` (`Refresh token has expired`), structure failures → `401 INVALID_REFRESH_TOKEN` (`Invalid refresh token`). The `jti` is signed but persistence tracks the SHA-256 hash of the whole token, not `jti`.
- `security/google-token-verifier.ts` (45 lines): `OAuth2Client.verifyIdToken` with `audience: client._clientId`; returns `{ sub, email, emailVerified, firstName, lastName, avatar }`; failures → `401 INVALID_GOOGLE_TOKEN`, missing email → `401 GOOGLE_NO_EMAIL`.

---

## 9. Authentication module

All paths below are relative to `src/modules/auth/`; line counts are physical.

### 9.1 File inventory (19 files)

| File | Lines | Exports |
|---|---:|---|
| `application/dto/auth.dto.ts` | 51 | `AuthTokensDto`, `AuthResultDto`, `RegisterCommand`, `LoginCommand`, `RefreshCommand`, `LogoutCommand`, `ForgotPasswordCommand`, `ResetPasswordCommand`, `GoogleSignInCommand` |
| `application/services/auth-token-issuer.service.ts` | 40 | `AuthTokenIssuerDeps`, `AuthTokenIssuer` |
| `application/use-cases/register.use-case.ts` | 38 | `RegisterUseCase` |
| `application/use-cases/login.use-case.ts` | 45 | `LoginUseCase` |
| `application/use-cases/google-sign-in.use-case.ts` | 54 | `GoogleSignInUseCase` |
| `application/use-cases/refresh.use-case.ts` | 55 | `RefreshTokensUseCase` |
| `application/use-cases/logout.use-case.ts` | 20 | `LogoutUseCase` |
| `application/use-cases/forgot-password.use-case.ts` | 45 | `ForgotPasswordUseCaseDeps`, `ForgotPasswordUseCase` |
| `application/use-cases/reset-password.use-case.ts` | 47 | `ResetPasswordUseCase` |
| `domain/services/token-service.port.ts` | 31 | `AccessTokenClaims`, `AccessTokenService`, `IssuedRefreshToken`, `RefreshTokenPayload`, `RefreshTokenService` |
| `domain/repositories/refresh-token.repository.ts` | 22 | `RefreshTokenSession`, `CreateRefreshTokenSessionData`, `RefreshTokenRepository` |
| `domain/repositories/password-reset-token.repository.ts` | 22 | `PasswordResetTokenRecord`, `CreatePasswordResetTokenData`, `PasswordResetTokenRepository` |
| `infrastructure/models/refresh-token.model.ts` | 29 | `RefreshTokenDocumentProps`, `RefreshTokenDocument`, `RefreshTokenModel` |
| `infrastructure/models/password-reset-token.model.ts` | 28 | `PasswordResetTokenDocumentProps`, `PasswordResetTokenDocument`, `PasswordResetTokenModel` |
| `infrastructure/repositories/mongo-refresh-token.repository.ts` | 49 | `MongoRefreshTokenRepository` |
| `infrastructure/repositories/mongo-password-reset-token.repository.ts` | 51 | `MongoPasswordResetTokenRepository` |
| `presentation/controllers/auth.controller.ts` | 88 | `AuthController` |
| `presentation/routes/auth.routes.ts` | 527 | `AuthRouterDeps`, `buildAuthRouter` |
| `presentation/validators/auth.validators.ts` | 54 | 7 schemas + 7 inferred input types |

### 9.2 DTOs and commands

| Type | Fields |
|---|---|
| `AuthTokensDto` | `accessToken`, `refreshToken`, `tokenType:'Bearer'`, `accessTokenExpiresIn:number`, `refreshTokenExpiresAt:string` |
| `AuthResultDto` | `user: UserProfileDto`, `tokens: AuthTokensDto` |
| `RegisterCommand` | `firstName`, `lastName`, `email`, `password`, `preferences?: UserPreferencesInput` |
| `LoginCommand` | `email`, `password` |
| `RefreshCommand` | `refreshToken` |
| `LogoutCommand` | `refreshToken?` |
| `ForgotPasswordCommand` | `email` |
| `ResetPasswordCommand` | `token`, `password` |
| `GoogleSignInCommand` | `idToken` only — preferences are a separate second argument to `GoogleSignInUseCase.execute` (API-shape inconsistency) |

### 9.3 Token model

| Token | Format | Secret | Lifetime | Storage |
|---|---|---|---|---|
| Access | JWT HS256 (`sub`, `email`, aud/iss) | `JWT_ACCESS_SECRET` | 15m | stateless |
| Refresh | JWT HS256 (`sub`, `jti`) | `JWT_REFRESH_SECRET` (distinct) | 7d | SHA-256 hash only in `refreshtokens`, TTL index |
| Reset | opaque 384-bit base64url | n/a | 15m | SHA-256 hash only in `passwordresetttokens`, single-use |

`AuthTokenIssuer.issue(userId,email)` signs the access token, issues a refresh JWT, persists **only** `sha256Hex(refreshToken)`, and returns `AuthTokensDto { accessToken, refreshToken, tokenType:'Bearer', accessTokenExpiresIn, refreshTokenExpiresAt(ISO) }`. `IssuedRefreshToken.jti` is exposed by the port but not used by persistence or use cases.

### 9.4 Application service and use cases

`AuthTokenIssuer` deps: `accessTokenService`, `refreshTokenService`, `refreshTokenRepository`, `accessTokenTtlSeconds`. `issue()` calls `sign({ sub, email })` → `issue(userId)` → `create({ userId, tokenHash: sha256Hex(token), expiresAt })`.

| Use case | Dependencies | Flow / errors |
|---|---|---|
| `RegisterUseCase` | userRepository, passwordHasher, authTokenIssuer | pre-check email → `409 EMAIL_ALREADY_EXISTS` (`An account with this email already exists`); argon2 hash → `User.create` → repo create (11000 → same conflict) → auto-login tokens |
| `LoginUseCase` | userRepository, passwordHasher, authTokenIssuer | generic `401 INVALID_CREDENTIALS` (`Invalid email or password`) for unknown/inactive/wrong password; lazily memoized dummy argon2 hash (`timing-equalizer::${Date.now()}::${Math.random()}`) equalizes the missing/inactive branch |
| `RefreshTokensUseCase` | refreshTokenService, refreshTokenRepository, userRepository, authTokenIssuer | verify JWT → hash lookup → missing `401 INVALID_REFRESH_TOKEN`; revoked → `revokeAllForUser` + `401 REFRESH_TOKEN_REUSE_DETECTED`; uid/expiry/user checks revoke that session → `401 INVALID_REFRESH_TOKEN`; revoke old → issue new pair. **Not atomic** |
| `LogoutUseCase` | refreshTokenRepository | idempotent; no token → return; hash lookup → revoke if not already revoked; unknown token → success |
| `ForgotPasswordUseCase` | userRepository, passwordResetTokenRepository, resetTokenTtlSeconds, optional sink | normalize email → silent return if missing/inactive → `invalidateAllForUser` → `generateOpaqueToken()` (48 bytes) → persist SHA-256 hash + expiry → invoke `onResetTokenIssued` |
| `ResetPasswordUseCase` | userRepository, passwordHasher, passwordResetTokenRepository, refreshTokenRepository | hash lookup → usable iff `usedAt === null && expiresAt > now` → `401 INVALID_PASSWORD_RESET_TOKEN` (`Password reset link is invalid or has expired`); hash new password → `save` → `markUsed` → `revokeAllForUser`. **Not atomic** |
| `GoogleSignInUseCase` | userRepository, googleTokenVerifier, authTokenIssuer | verify ID token → find by `googleId` → else by email (link via `linkGoogleAccount`, conditional `markEmailVerified`, avatar only if absent) → else `User.createOAuthUser` with firstName fallback `'User'` and lastName fallback `''` → issue tokens |

### 9.5 Domain ports/repositories

- `token-service.port.ts`: `AccessTokenService.sign/verify`; `RefreshTokenService.issue/verify`; `IssuedRefreshToken { token, jti, expiresAt }`; `RefreshTokenPayload { sub, jti, exp }`.
- `refresh-token.repository.ts`: `RefreshTokenSession { id,userId,tokenHash,expiresAt,revokedAt,createdAt }`; methods `create`, `findByTokenHash`, `revokeById`, `revokeAllForUser(userId, exceptId?)` (`exceptId` is never used by callers).
- `password-reset-token.repository.ts`: `PasswordResetTokenRecord { id,userId,tokenHash,expiresAt,usedAt,createdAt }`; methods `create`, `findByTokenHash`, `markUsed`, `invalidateAllForUser`.

### 9.6 Infrastructure models/repositories

| File | Shape / methods |
|---|---|
| `models/refresh-token.model.ts` (29) | `_id:String`, `userId` required+index, `tokenHash` required+unique, `expiresAt:Date` required, `revokedAt:Date\|null` default `null`; `{ timestamps:{ createdAt:true, updatedAt:false }, versionKey:false }`; TTL `{ expiresAt:1 }, expireAfterSeconds:0`; model name `'RefreshToken'` |
| `models/password-reset-token.model.ts` (28) | same pattern with `usedAt` and model name `'PasswordResetToken'`; TTL on `expiresAt` |
| `mongo-refresh-token.repository.ts` (49) | `create`, `findByTokenHash`, `revokeById` (`updateOne({_id, revokedAt:null}, {$set:{revokedAt:now}})`), `revokeAllForUser` (`updateMany` with optional `_id $ne exceptId`). No duplicate-key handling on create; no `matchedCount` checks |
| `mongo-password-reset-token.repository.ts` (51) | `create`, `findByTokenHash`, `markUsed` (conditional on `usedAt:null`), `invalidateAllForUser` (`updateMany({userId,usedAt:null},{$set:{usedAt:now}})`). Prior tokens are marked used, not deleted |

### 9.7 Presentation

`AuthController` methods (all via `sendSuccess`): `register` → 201 `{ user, tokens }`; `login` → 200 `{ user, tokens }`; `me` → 200 `{ user }` (missing id → `401 AUTHENTICATION_REQUIRED`); `refresh` → 200 `{ tokens }`; `logout` → 200 `{ message:'Logged out successfully' }`; `forgotPassword` → 200 `{ message:'If an account with that email exists, a password reset link has been sent.' }`; `resetPassword` → 200 `{ message:'Your password has been reset successfully. Please sign in with your new password.' }`; `googleSignIn` → 200 `{ user, tokens }` or `403 GOOGLE_SIGN_IN_DISABLED` (`Google sign-in is not configured. Set GOOGLE_CLIENT_ID to enable it.`) when the use case is null.

`buildAuthRouter` chains:

| Route | Chain | Documented outcomes |
|---|---|---|
| `POST /register` | limiter → `validate(body:registerSchema)` → controller | 201; 409 `EMAIL_ALREADY_EXISTS`; 422; 429 |
| `POST /login` | limiter → `validate(body:loginSchema)` → controller | 200; 401 `INVALID_CREDENTIALS`; 422; 429 |
| `GET /me` | authenticate only (**no limiter**) | 200; 401 `AUTHENTICATION_REQUIRED`/`INVALID_ACCESS_TOKEN`; 403 `ACCOUNT_INACTIVE` |
| `POST /refresh` | limiter → `validate(body:refreshSchema)` → controller | 200; 401 `INVALID_REFRESH_TOKEN`/`REFRESH_TOKEN_REUSE_DETECTED`; 422; 429 |
| `POST /logout` | limiter → `validate(body:logoutSchema)` → controller | 200; 429; body not required (`refreshToken` optional) |
| `POST /forgot-password` | limiter → `validate(body:forgotPasswordSchema)` → controller | 200; 422; 429 |
| `POST /reset-password` | limiter → `validate(body:resetPasswordSchema)` → controller | 200; 401 `INVALID_PASSWORD_RESET_TOKEN`; 422; 429 |
| `POST /google` | limiter → `validate(body:googleSignInSchema)` → controller | 200; 401; 429 (Swagger omits 403/422) |

`auth.validators.ts`: `registerSchema` (`personNameSchema` ×2, `emailSchema`, `strongPasswordSchema`, optional `userPreferencesSchema`); `loginSchema` (email + password `min(1,'Password is required')`/`max(128,…)`); `refreshSchema` / `logoutSchema` (`refreshToken` 20–4096, optional for logout); `forgotPasswordSchema` (email); `resetPasswordSchema` (`token` 20–256 + strong password); `googleSignInSchema` (`idToken` 20–4096 + optional preferences).

### 9.8 Defects and oddities

- OAuth-only accounts have `passwordHash = null`, so `getPasswordHash()` throws `VALIDATION_ERROR` instead of `INVALID_CREDENTIALS` / `INVALID_PASSWORD` in login, change-email, and change-password.
- Google sign-in passes `lastName: googlePayload.lastName || ''`, but `User.validateName` requires 2–40 chars → accounts without a surname fail.
- `linkGoogleAccount` overwrites `authProvider = 'google'` and does not check whether that `googleId` is already linked; the schema is sparse but not unique.
- Refresh reuse detection and reset flows are multi-write, non-atomic; sessions can be stranded or partially updated.
- Reset-token delivery exists only as a dev `logger.debug` sink; production has no transport.
- `/auth/google` Swagger omits possible 403 `GOOGLE_SIGN_IN_DISABLED` and 422 validation responses.

---

## 10. Users module

All paths below are relative to `src/modules/users/`; line counts are physical.

### 10.1 File inventory (16 files)

| File | Lines | Exports / role |
|---|---:|---|
| `domain/entities/user.entity.ts` | 363 | `AuthProvider`, `RegisterUserData`, `CreateOAuthUserData`, `ReconstructUserData`, `PublicUserData`, `User` |
| `domain/repositories/user.repository.ts` | 14 | `UserRepository` (5 methods) |
| `domain/value-objects/user-preferences.vo.ts` | 88 | `LANGUAGE_VALUES`, `DISTANCE_UNIT_VALUES`, `CURRENCY_VALUES`, `UserPreferences` |
| `application/dto/user-preferences.schema.ts` | 19 | `userPreferencesSchema`, `UserPreferencesInput` |
| `application/dto/user-profile.dto.ts` | 33 | `UserProfileDto`, `toUserProfileDto` |
| `application/use-cases/get-user-profile.use-case.ts` | 18 | `GetUserProfileUseCase` |
| `application/use-cases/update-user-profile.use-case.ts` | 31 | `UpdateUserProfileCommand`, `UpdateUserProfileUseCase` |
| `application/use-cases/update-user-preferences.use-case.ts` | 25 | `UpdateUserPreferencesCommand`, `UpdateUserPreferencesUseCase` |
| `application/use-cases/change-email.use-case.ts` | 42 | `ChangeEmailCommand`, `ChangeEmailUseCase` |
| `application/use-cases/change-password.use-case.ts` | 40 | `ChangePasswordCommand`, `ChangePasswordUseCase` |
| `infrastructure/models/user.model.ts` | 70 | `UserDocumentProps`, `UserDocument`, `UserModel` |
| `infrastructure/repositories/user.mapper.ts` | 45 | `toDomainEntity`, `toNewDocument` |
| `infrastructure/repositories/mongo-user.repository.ts` | 77 | `MongoUserRepository` |
| `presentation/controllers/user.controller.ts` | 129 | `UserController` |
| `presentation/routes/user.routes.ts` | 364 | `buildUserRouter` |
| `presentation/validators/user.validators.ts` | 29 | 4 schemas + 4 inferred input types |

### 10.2 Domain

`User` aggregate private fields: `_id, _firstName, _lastName, _email, _passwordHash: string|null, _avatar, _isEmailVerified, _isActive, _authProvider: 'local'|'google', _googleId: string|null, _preferences, _createdAt, _updatedAt`. Constants `EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/`, `EMAIL_MAX_LENGTH = 254`, `AVATAR_MAX_LENGTH = 512`.

Factories: `create(RegisterUserData)` (local, `isEmailVerified=false`, `authProvider='local'`, `googleId=null`); `createOAuthUser(CreateOAuthUserData)` (`passwordHash=null`, caller-supplied verification, `authProvider='google'`); `reconstruct(ReconstructUserData)` (no validation).

Behavior: `getPasswordHash()` (deprecated; throws `ValidationError('This account has no password set')` when null), `hasPassword()`, `changeEmail`, `updateProfile`, `changePasswordHash` (accepts any string with `length >= 20`, not a hash-format check), `linkGoogleAccount`, `updatePreferences`, `markEmailVerified`, `deactivate`, `reactivate`, `toPersistence()` (includes `passwordHash` and `googleId`), `toPublic()` (excludes both). Validation helpers: email normalize/trim/lowercase + regex; names trim 2–40; avatar trim, empty → null, max 512.

`UserPreferences` immutable VO: `LANGUAGE_VALUES = ['en','fr','ar']`, `DISTANCE_UNIT_VALUES = ['km','mi']`, `CURRENCY_VALUES = ['TND','EUR','USD']`, defaults `en/km/TND`; `create`/`fromData` validate via `pickValue`; `update(patch)` uses `patch.field ?? this.field` and **does not validate**.

`UserRepository`: `findById`, `findByEmail`, `findByGoogleId`, `create`, `save`.

### 10.3 Application

| Use case | Flow / errors |
|---|---|
| `GetUserProfileUseCase` | load or `404 USER_NOT_FOUND`; inactive → `403 ACCOUNT_INACTIVE` (`This account has been deactivated`); return DTO |
| `UpdateUserProfileUseCase` | load or `404 USER_NOT_FOUND`; `updateProfile({firstName,lastName,avatar})`; save; **no `isActive` check** |
| `UpdateUserPreferencesUseCase` | load or `404 USER_NOT_FOUND`; `updatePreferences(patch)`; save; **no `isActive` check** |
| `ChangeEmailUseCase` | load or `404 USER_NOT_FOUND`; verify current password via `getPasswordHash()` or `401 INVALID_PASSWORD` (`Incorrect password`); uniqueness pre-check → `409 EMAIL_ALREADY_EXISTS`; `changeEmail`; save. Does **not** reset `isEmailVerified` |
| `ChangePasswordUseCase` | load or 404; verify current password or 401; hash new; `changePasswordHash`; save; `refreshTokenRepository.revokeAllForUser(id)`; controller returns `Password changed successfully. Please sign in again.` |

`toUserProfileDto(user)` reads `toPublic()` and serializes `createdAt`/`updatedAt` to ISO strings; `passwordHash` cannot leak. Zod schemas are derived from VO enums (`userPreferencesSchema`).

### 10.4 Infrastructure

`user.model.ts`: `_id:String` (UUID from domain), trimmed required names, unique lowercase trimmed `email`, `passwordHash: String|null` with `select:false`, `avatar: String|null`, `isEmailVerified` default false, `isActive` default true, `authProvider` enum `['local','google']` default `'local'`, `googleId: String|null` with `sparse:true` (**not unique**), preference enums with defaults, `{ timestamps:true, versionKey:false }`. Unique index on `email`; sparse index on `googleId`.

`user.mapper.ts`: `toDomainEntity` defaults `passwordHash ?? null`, `avatar ?? null`, `authProvider ?? 'local'`, `googleId ?? null`; `toNewDocument` uses `toPersistence()`.

`mongo-user.repository.ts`: all `find*` calls add `.select('+passwordHash')`; `create`/`save` translate Mongo 11000 to `409 EMAIL_ALREADY_EXISTS` (`An account with this email already exists`); `save` uses `updateOne({_id},{$set:{…mutable fields…,updatedAt}})` and returns the input entity while **ignoring `matchedCount`**.

### 10.5 Presentation

`UserController` requires `req.user.id` in every method (`401 AUTHENTICATION_REQUIRED` otherwise). `getProfile` → `{ user }`; `updateProfile` → `{ user }`; `updatePreferences` → `{ user }`; `changeEmail` → `{ user }`; `changePassword` → `{ message:'Password changed successfully. Please sign in again.' }`; `uploadAvatar` requires `req.file` else `ValidationError('Avatar image is required', [{field:'avatar',message:'Attach an image using the "avatar" field'}])`, then get profile → `publicMediaPath('avatars', filename)` → update → `deleteLocalMedia(old)`; `removeAvatar` mirrors with `avatar:null`.

Routes (all behind `authenticate`): `GET /me`; `PATCH /me` (write limiter + `updateProfileSchema`); `POST /me/avatar` (limiter + `uploadAvatarImage`); `DELETE /me/avatar` (limiter); `PATCH /me/preferences` (limiter + `updatePreferencesSchema`); `PUT /me/email` (limiter + `changeEmailSchema`); `PUT /me/password` (limiter + `changePasswordSchema`).

Validators: `updateProfileSchema` (`firstName`/`lastName` via `personNameSchema`, `avatar` string ≤512 nullable; all optional, no "at least one field" refinement); `updatePreferencesSchema` (`preferences` object with optional inner fields); `changeEmailSchema` (`newEmail` + `currentPassword` 1–128); `changePasswordSchema` (`currentPassword` 1–128 + `newPassword` strong).

### 10.6 Defects and oddities

- `getPasswordHash()` breaks OAuth-only accounts in login/change-email/change-password (wrong error code, possible state leak).
- `UserPreferences.update()` bypasses VO validation; callers other than Zod-validated routes could persist invalid enum values.
- `changeEmail` leaves `isEmailVerified` true; no re-verification or session revocation.
- `googleId` sparse but not unique; `linkGoogleAccount` lacks collision checks and overwrites provenance.
- `save()` ignores `matchedCount` → updates to missing users silently succeed.
- `PATCH /users/me` accepts an arbitrary `avatar` string (no URL/path constraint), desynchronizing media storage.
- Many Swagger error responses are written as `401: $ref: '#/components/schemas/ErrorResponse'` directly on the response object rather than under `content.application/json.schema`; `/auth/google` also omits 403/422.

---

## 11. Cars module — domain

### 11.1 `car.entity.ts` (349 lines)

`Car` aggregate root. Constants: `VIN_LENGTH=17`, `MAX_STRING_LENGTH=100`. Interfaces `IdentificationData`, `CreateCarData`, `ReconstructCarData`. Private constructor; factories `create` (generates `randomUUID()`, validates, defaults `status='active'`) and `reconstruct` (no validation). Getters for all fields plus computed `statusLabel` (`active → 'Everything looks good'`, `maintenance → 'Maintenance due soon'`, `inactive → 'Vehicle inactive'`) and `fuelLabel` (`gasoline→Petrol`, `diesel→Diesel`, `electric→Electric`, `hybrid→Hybrid`, `flex_fuel→Flex Fuel`).

Behavior: `updateProfile` (per-field validation, always touches), `updateMileage`, `updateServiceInterval`, `deactivate`, `reactivate`, `markMaintenanceDue`, `updateIdentification` (no validation). Serialization: `toPersistence()` full shape; `toPublic()` currently returns the same shape (includes `ownerId`, `identification`, `Date` objects).

Validation helpers: `validateRequired` (ownerId), `validateString` (trim, 1-100), `validateYear` (integer 1900-2099), `validateNonNegative` (`Number.isFinite && >= 0`, rounds), `validateVin` (trim/uppercase, empty allowed, else exactly 17 chars, no charset check), `validateEnum` (used only for `fuelType`).

### 11.2 `car-part.entity.ts` (140 lines)

`CarPart` = one part-zone status. Composite deterministic `id = ${carId}:${partId}`. `create` validates `partId` against 30 allowed IDs and `status` against 5 values; `updateStatus(status, meta?)` validates status, merges only defined meta, updates timestamp. `toPersistence()` and `toPublic()` differ only in date formatting (ISO for timestamps in `toPublic`, but `replacedAt` stays `Date | null`).

### 11.3 `maintenance.entity.ts` (220 lines)

`Maintenance` service record. `create` validates `type` (11 values) and `title` (1-200) and non-negative `cost`; `id=crypto.randomUUID()`; optional fields default to null/now/[]; `updateProfile` validates type/title/cost only. `validateNonNegative` rejects only `typeof !== 'number' || value < 0` (so `NaN`/`Infinity` pass). `parts` getter copies defensively but `create`/`updateProfile`/serializers expose the internal array.

### 11.4 Value objects, enums, ports

- `car.enums.ts`: `FUEL_TYPE_VALUES = ['gasoline','diesel','electric','hybrid','flex_fuel']`, `CAR_STATUS_VALUES = ['active','maintenance','inactive']`, plus derived types.
- `maintenance.enums.ts`: 11 `MAINTENANCE_TYPE_VALUES` and a `MAINTENANCE_TYPE_LABELS` map (currently unused).
- `part-status.vo.ts`: `PART_STATUS_VALUES = ['original','replaced','serviced','worn','damaged']`, 30 `VALID_PART_IDS`, `isValidPartId` type guard.
- `vin-decode-result.vo.ts`: `VinConfidence = 'HIGH'|'MEDIUM'|'LOW'`, `VinSuggestion`, and the 30-field `VinDecodeResult` (make/model/year/fuel/transmission/body/trim/drivetrain/engine/plant fields, `batteryKWh`, `electrificationLevel`, `engineKw`, `displacementCc`, `missingFields`, `suggestions`, `source`, `confidence`).
- Repository contracts: `CarRepository` (7 methods), `CarPartRepository` (5), `MaintenanceRepository` (6), `VehicleConfigRepository` (6) with `EngineConfig`, `TransmissionConfig`, `VehicleConfiguration`.
- Service ports: `VinProvider { name, decode, isAvailable }`, `VinDecoderService { decode }` (**unused**), `VehicleCatalogProvider { getMakes, getModelsByMake, isAvailable }`.

---

## 12. Cars module — application

### 12.1 DTOs and schemas

- `car.dto.ts`: `CarDto` = 21 fields (including `ownerId`, labels, ISO dates); `toCarDto(car)` reads `toPublic()` and adds labels.
- `car-part.dto.ts`: `CarPartDto` = 10 fields; `toCarPartDto` converts `replacedAt` to ISO.
- `maintenance.dto.ts`: `MaintenanceDto` = 15 fields; `toMaintenanceDto` copies the ISO strings from `toPublic()`.
- `car-create.schema.ts`: `createCarSchema` exact rules — make/model trim 1-50; year int 1900-2099; fuelType enum; transmission trim 1-30; mileage ≥0; color trim 1-30; colorName trim 1-50; vin trim max 17 default `''`; licensePlate trim 1-20; engine trim 1-100; status enum default `active`; image string ≤512 nullable; serviceInterval ≥0 default 10000; identification object (method `VIN|MANUAL`, confidence `HIGH|MEDIUM|LOW|USER_PROVIDED`, confirmedByUser default true, confirmedAt ISO datetime nullable) optional. `updateCarSchema` = all optional variants.
- `car-part.schema.ts`: `upsertCarPartSchema` — status enum (5), `replacedAt` string nullable (**no date validation**), `mileageAtReplacement` ≥0 nullable, `notes` ≤500 nullable; `carPartIdParamSchema` = enum of 30 IDs (with a tuple cast).
- `maintenance-create.schema.ts`: `createMaintenanceSchema` — type enum (11), title trim 1-200, cost ≥0, mileage/nextServiceMileage ≥0 nullable, `date: z.coerce.date()` optional, garage trim ≤100, category trim ≤50, notes ≤1000, parts array of strings; `updateMaintenanceSchema` all optional.

### 12.2 Use cases (15)

| File | Dependencies | execute signature | Key behavior / errors |
|---|---|---|---|
| `create-car` | CarRepository, UserRepository | `(command: CreateCarInput & {ownerId})` | verify owner exists → `404 USER_NOT_FOUND`; per-owner VIN uniqueness → `409 VIN_ALREADY_EXISTS_IN_GARAGE`; `Car.create`; save; DTO |
| `get-car` | CarRepository | `(carId, ownerId)` | `404 CAR_NOT_FOUND`, owner check → `403 FORBIDDEN` |
| `list-cars` | CarRepository | `(ownerId)` | owner-scoped find, map to DTO (no pagination) |
| `update-car` | CarRepository | `(carId, ownerId, patch)` | 404/403; profile fields; mileage/interval; status switch; identification merge; save |
| `delete-car` | CarRepository | `(carId, ownerId)` | 404/403; delete (no cascade) |
| `decode-vin` | **infra** `VinService` | `(vin)` | normalize uppercase; 3 × `422 INVALID_VIN_FORMAT` (length, charset, I/O/Q); delegate to cache/provider chain |
| `create-maintenance` | MaintenanceRepository, CarRepository | `(command & {carId,ownerId})` | 404 CAR_NOT_FOUND; 403 ACCESS_DENIED; entity create; save |
| `get-maintenance` | MaintenanceRepository, CarRepository | `(carId,id,userId)` | same auth; 404 MAINTENANCE_NOT_FOUND |
| `list-maintenance` | MaintenanceRepository, CarRepository | `(carId,userId)` | same auth; find all by car |
| `update-maintenance` | MaintenanceRepository, CarRepository | `(carId,id,userId,input)` | auth first, then record lookup; updateProfile; save |
| `delete-maintenance` | MaintenanceRepository, CarRepository | `(carId,id,userId)` | auth; record lookup; delete by id |
| `get-car-parts` | CarPartRepository, CarRepository | `(carId,userId)` | auth; list part statuses |
| `get-car-part-status` | CarPartRepository, CarRepository | `(carId,partId,userId)` | auth; returns `null` for missing part (no 404) |
| `upsert-car-part-status` | CarPartRepository, CarRepository | `(carId,partId,userId,input)` | auth; find existing → `updateStatus` or `CarPart.create`; upsert |
| `delete-car-part-status` | CarPartRepository, CarRepository | `(carId,partId,userId)` | auth; idempotent delete |

All car-part use cases import `CarRepository` via the self-referential path `../../../cars/domain/repositories/car.repository.js` instead of `../../domain/...`.

---

## 13. Cars module — infrastructure

All Mongoose models use `timestamps: true` and `versionKey: false`. Physical line counts are shown in parentheses.

### 13.1 Models

| File | Shape / fields | Indexes |
|---|---|---|
| `models/car.model.ts` (90) | `IdentificationDocumentProps { method:'VIN'\|'MANUAL', provider:string\|null, confidence:'HIGH'\|'MEDIUM'\|'LOW'\|'USER_PROVIDED', confirmedByUser:boolean, confirmedAt:Date\|null }`; `CarDocumentProps` = UUID `_id:String`, `ownerId`, `make`, `model`, `year`, `fuelType` enum, `transmission`, `mileage` default `0`, `color`, `colorName`, `vin`, `licensePlate`, `engine`, `status` enum default `'active'`, `image` default `null`, `serviceInterval` default `10000`, `identification` subdoc default `{ method:'MANUAL', provider:null, confidence:'USER_PROVIDED', confirmedByUser:true, confirmedAt:null }` | `ownerId`; unique partial `{ vin:1, ownerId:1 }` named `unique_vin_ownerId`, `partialFilterExpression:{ vin:{ $gt:'' } }`. `config/database.ts` drops legacy `vin_1_ownerId_1` at boot. |
| `models/car-part.model.ts` (37) | `_id:String` = `${carId}:${partId}`, `carId`, `ownerId`, `partId`, `status` enum, `replacedAt:Date\|null` default `null`, `mileageAtReplacement:Number\|null` default `null`, `notes:String\|null` default `null` | `carId`, `ownerId`, unique `{ carId:1, partId:1 }` |
| `models/maintenance.model.ts` (50) | `_id:String`, `carId`, `ownerId`, `type` enum, `title`, `cost` default `0`, `mileage:null`, `date` default `Date.now`, `garage/category/notes:null`, `parts:[String]` default `[]`, `nextServiceMileage:null` | `carId`, `ownerId`; no compound/unique |
| `models/vehicle-config.model.ts` (71) | `engineConfigSchema` (`_id:false`): `name`, `displacementCc`, `cylinders`, `powerHp`, `fuelType`; `transmissionConfigSchema` (`_id:false`): `name`, `type`, `gears`; main `_id:String`, `make`, `model`, `yearFrom`, `yearTo`, `engines`, `transmissions`, `market` default `'Global'` | `make`, `model`, compound `{make:1,model:1,yearFrom:1,yearTo:1}` (not unique) |
| `models/vin-cache.model.ts` (25) | `_id:String`, `vin:String` unique+indexed, `result:Schema.Types.Mixed`, `source:String`, `createdAt` from timestamps | unique `vin`; TTL `{createdAt:1}` `expireAfterSeconds:86400` (24 h) |

### 13.2 Mappers and repositories

| File | Exports / methods |
|---|---|
| `repositories/car.mapper.ts` (71) | `toDomainEntity(document: CarDocument): Car` uses `Car.reconstruct`, maps `identification` only when present; `toNewDocument(car: Car): CarDocumentProps` uses `toPersistence()`, defaults missing identification to `MANUAL/USER_PROVIDED/confirmedByUser:true/confirmedAt:null`. |
| `repositories/car-part.mapper.ts` (35) | `toDomainEntity(document: CarPartDocument): CarPart` maps `?? undefined` for nullable metadata; `toNewDocument(carPart: CarPart): CarPartDocumentProps`. |
| `repositories/maintenance.mapper.ts` (45) | `toDomainEntity(document: MaintenanceDocument): Maintenance`; `toNewDocument(maintenance: Maintenance): MaintenanceDocumentProps`. |
| `repositories/mongo-car.repository.ts` (90) | `isDuplicateKeyError` (`code === 11000`); `findById`, `findByOwnerId` (sort `createdAt:-1`), `findByVin` / `findByVinAndOwnerId` (return `null` for empty VIN), `create` (`ConflictError('You already have a vehicle with this VIN in your garage','VIN_ALREADY_EXISTS_IN_GARAGE')` on 11000), `save` (`updateOne` with `$set` of all mutable fields incl. `identification` and `updatedAt`; returns the **input** entity), `delete`. |
| `repositories/mongo-car-part.repository.ts` (34) | `findByCarId` (sort `partId:1`), `findByCarIdAndPartId` (`findById('${carId}:${partId}')`), `upsert` (`findOneAndUpdate({_id},{$set:data},{upsert:true,new:true})`, returns mapped persisted doc), `deleteByCarIdAndPartId`, `deleteAllByCarId`. **No error translation; `$set` includes `_id`/`createdAt`, overwriting `createdAt` on existing records.** |
| `repositories/mongo-maintenance.repository.ts` (41) | `findByCarId` (`find().sort({date:-1}).lean()`), `findByCarIdAndId`, `create` (returns input entity), `save` (`findOneAndUpdate({_id,carId},{$set:data},{new:true})`, **ignores returned doc and returns input entity**), `delete` (`findByIdAndDelete`), `deleteAllByCarId`. Uses `lean()` + `as any` into a mapper typed for `HydratedDocument`. |
| `repositories/mongo-vehicle-config.repository.ts` (125) | `FALLBACK_MIN_YEAR = 1990`; constructor takes `VehicleCatalogProvider`. `findDistinctMakes()` prefers provider makes then `VehicleConfigModel.distinct('make')`; `findModelsByMake()` prefers provider models then `distinct('model',{make:RegExp})`; `findByMakeModelYear()` matches `{make:RegExp,model:RegExp,yearFrom:{$lte:year},yearTo:{$gte:year}}`; `findEngines()` / `findTransmissions()` dedupe by `name` with `Map`; `findYears()` builds `Set` from `max(yearFrom,1990)` to `min(yearTo,currentYear+1)`, falls back to full `currentYear+1 → 1990` range when empty, returns descending. **Regex metacharacters are not escaped (`:35,47-48,99-100`).** |

### 13.3 External services

| File | Contract / endpoint / behavior |
|---|---|
| `services/vin-service.ts` (64) | `constructor(...providers: VinProvider[])` keeps only `isAvailable()` providers. `decode(vin)` normalizes trim+uppercase, reads `VinCacheModel.findOne({vin}).lean()` (errors swallowed), tries providers in constructor order, caches truthy results with `findOneAndUpdate({vin},{vin,result,source},{upsert:true,new:true})` (write errors swallowed), logs failures with `logger.warn` using the message template `VIN provider "<name>" failed for <normalized>` plus `{ error: err }`, and throws dynamic-imported `AppError('Could not decode this VIN. Please check and try again.',422,'VIN_DECODE_FAILED')` when all providers fail. |
| `services/nhtsa-vin-decoder.ts` (167) | `VinProvider` `name='nhtsa'`, always available. `GET https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValuesExtended/${vin}?format=json`, 10 s `AbortSignal.timeout`, no retries/cache. Returns `null` on fetch/non-OK/empty/undecodable (mandatory `Make`/`Model`/`ModelYear` missing; fatal `ErrorCode` not in `0,1,5`). Fuel mapping checks secondary flex-fuel first, then primary; `ElectrificationLevel` BEV→electric, HEV/hybrid/PHEV→hybrid. `missingFields` may include `engine`, `transmission`, `doors`; `confidence` `HIGH` iff no missing fields; `suggestions = {}`. |
| `services/nhtsa-normalizer.ts` (31) | `normalizeNhtsaField` trims and maps `''`, `Not Applicable`, `Not Available`, `Unknown`, `Not Applicable (Push Button)`, `0`, `Not Supported`, `Not Required` → `null`; `normalizeNhtsaNumber` `parseFloat` → `null` on NaN; `normalizeMakeName` trim+uppercase; `normalizeModelName` trim only. |
| `services/auto-dev-vin-decoder.ts` (136) | `VinProvider` `name='auto.dev'`; `(apiKey, baseUrl='https://api.auto.dev')`, available iff `Boolean(apiKey)`. `GET ${baseUrl}/vin/${encodeURIComponent(vin)}` with `Authorization: Bearer ${apiKey}`, `Accept: application/json`, 10 s timeout, no retries. Any failure/missing make-model-year → `null`. FUEL_MAP: gasoline/petrol→gasoline, diesel, electric, flex fuel/e85→flex_fuel, hybrid/plug-in hybrid→hybrid, default gasoline. `missingFields` for missing engine/transmission; `confidence` HIGH/MEDIUM; `source:'auto.dev'`; NHTSA-only fields empty/zero/null; `engineDisplacementL` from `displacementCc/1000` fixed(1). |
| `services/nhtsa-vehicle-catalog.service.ts` (112) | `NHTSA_BASE_URL='https://vpic.nhtsa.dot.gov/api/vehicles'`, `TIMEOUT_MS=10000`, `MAX_RETRIES=1`, `CACHE_TTL_MS=24h`; module-level `makeCache: Map<string,{data:string[],timestamp:number}>` keyed `'makes'` and normalized make. `getMakes()` → `GetMakesForVehicleType/car?format=json`; `getModelsByMake()` → `GetModelsForMake/${encodeURIComponent(makeName)}?format=json` returning `normalizeMakeName(r.Make_Name)+'-'+r.Model_Name` (e.g. `BMW-320d`). `fetchWithRetry<T>` performs up to 2 attempts; failures → `[]`. `isAvailable()` always `true`. |
| `services/vehdb-catalog.service.ts` (139) | `VehicleSpec { uuid, make, model, year, trim, body, driveType, fuelType, engineCylinders, engineCc, numDoors, transmission, epaClass, mpgCity, mpgHighway, mpgCombined }`; `(apiKey, baseUrl='https://api.vehdb.com/v1')`, available iff key. `searchVehicles({make,model?,year?})` → `GET ${baseUrl}/cars?make=...&model?&year?&per_page=25`; `getVehicleByUuid(uuid)` → `GET ${baseUrl}/cars/${encodeURIComponent(uuid)}` (**not exposed by any route**). Bearer auth, Accept JSON, 10 s timeout, 2 attempts, `[]`/`null` on failure, no cache. |

---

## 14. Cars module — presentation

### 14.1 Controllers

| File | Methods / behavior |
|---|---|
| `controllers/car.controller.ts` (107) | Deps: 5 car use cases. `create` → `201 {car}` with `{...body, ownerId:userId}`; `getCar` / `listMyCars` / `updateCar`; `uploadImage` requires `req.file` else `ValidationError('Car image is required',[{field:'image',message:'Attach an image using the "image" field'}])`, first calls `GetCarUseCase` for ownership, then `updateCarUseCase` with `publicMediaPath('cars', req.file.filename)`, then `deleteLocalMedia(current.image)`; `removeImage` mirrors this with `image:null`; `deleteCar` → `{ message:'Car deleted successfully' }`. Every method calls private `requireUserId(req)` which throws `UnauthorizedError('Authentication required','AUTHENTICATION_REQUIRED')`. |
| `controllers/car-part.controller.ts` (64) | `listByCar → {parts}`, `getPartStatus → {part}` (may be `null`), `upsert → {part}`, `delete → { message:'Part status deleted successfully' }`; same `requireUserId`. |
| `controllers/maintenance.controller.ts` (74) | `listByCar → {records}`, `create → 201 {record}` with `{...body, carId, ownerId:userId}`, `getOne → {record}`, `update → {record}`, `delete → { message:'Maintenance record deleted successfully' }`; same `requireUserId`. |
| `controllers/vehicle-catalog.controller.ts` (101) | Deps: `vehicleConfigRepository: VehicleConfigRepository` and `vehdbService: VehdbCatalogService | null`; **no use cases**. `getMakes → {makes}`. `getModels` requires `make` else `AppError('Make parameter is required',422,'MISSING_PARAMETER')`. `getYears` requires make+model else `'Make and model parameters are required'`. `getConfigurations`/`getEngines`/`getTransmissions` require make+model+year else `'Make, model, and year parameters are required'`; `year = Number(req.query.year)` and only truthiness-checked (no bounds/integer validation). `getVehicleSpecs` requires `make`, optional `model`/`year`, returns `{specs:[]}` when VehDB unavailable, else `{specs}` from `searchVehicles`. |
| `controllers/vin-decode.controller.ts` (51) | Reads `req.body?.vin ?? req.params?.vin`, calls `DecodeVinUseCase`, responds `{ vin, decoded:{ make, model, year, fuelType, fuelLabel, transmission, bodyClass, trim, drivetrain, plantCountry, engineCylinders, engineHP, doors, engineConfiguration, engineDisplacementL, transmissionSpeeds, valveTrainDesign, plantCity, plantState, manufacturer, vehicleType, batteryKWh, electrificationLevel, engineKw: result.engineKw ?? 0, displacementCc: result.displacementCc ?? 0 }, missingFields, suggestions, source, confidence }`. |

### 14.2 Routers

| Router file | Route chain |
|---|---|
| `routes/car.routes.ts` (314) | `POST /` = authenticate → write limiter → `validate({body:createCarSchema})` → `create`; `GET /` = authenticate → `listMyCars`; `POST /:id/image` = authenticate → limiter → `uploadCarImage` → `uploadImage`; `DELETE /:id/image`; `GET /:id`; `PATCH /:id` = authenticate → limiter → `validate({body:updateCarSchema})` → `updateCar`; `DELETE /:id`. Complete Swagger JSDoc with `operationId`s `createCar`, `listMyCars`, `uploadCarImage`, `removeCarImage`, `getCar`, `updateCar`, `deleteCar`. |
| `routes/car-part.routes.ts` (231) | `Router({mergeParams:true})` mounted at `/cars/:carId/parts`. `GET /` = authenticate → `listByCar`; `GET /:partId` = authenticate → `validate({params:carPartIdParamSchema})` → `getPartStatus`; `PUT /:partId` = authenticate → limiter → `validate({params, body:upsertCarPartSchema})` → `upsert`; `DELETE /:partId` = authenticate → limiter → `validate({params})` → `delete`. Swagger tag `Car Parts`; `partId` enum documented. |
| `routes/maintenance.routes.ts` (272) | `Router({mergeParams:true})` mounted at `/cars/:carId/maintenance`. `GET /`, `POST /` (validate create), `GET /:id`, `PATCH /:id` (validate update), `DELETE /:id`; write routes use the limiter. Swagger tag `Maintenance`. |
| `routes/vehicle-catalog.routes.ts` (24) | `GET /makes`, `/models`, `/years`, `/configurations`, `/engines`, `/transmissions`, `/specs`; all authenticate only, **no limiter, no Swagger JSDoc**. |
| `routes/vin-decode.routes.ts` (67) | Defines `GET /decode-vin/:vin` (authenticate → limiter → `decode`) with Swagger tag `VIN Decode`, `operationId:decodeVin`, `vin` min/max 17, response key `data.decode` (singular). **Never imported/mounted**; the live route is the inline `POST /cars/decode-vin` in `app/routes.ts`. |

### 14.3 Validators

- `validators/car.validators.ts` (8): re-exports `createCarSchema`, `updateCarSchema`, `CreateCarBody`, `UpdateCarBody`.
- `validators/car-part.validators.ts` (7): re-exports `upsertCarPartSchema`, `carPartIdParamSchema`, `UpsertCarPartBody`.
- `validators/maintenance.validators.ts` (2): re-exports `createMaintenanceSchema`, `updateMaintenanceSchema`, `CreateMaintenanceInput`, `UpdateMaintenanceInput`.

---

## 15. Data model and indexes

*(Expanded from infrastructure report.)*

| Collection | Model file | Key fields | Indexes |
|---|---|---|---|
| `users` | `users/infrastructure/models/user.model.ts` | `_id:String(UUID)`, email unique/lowercase, `passwordHash select:false`, prefs, flags | unique email; Mongoose timestamps |
| `refreshtokens` | `auth/infrastructure/models/refresh-token.model.ts` | `userId`, `tokenHash`, `expiresAt`, `revokedAt` | userId index, unique tokenHash, TTL on `expiresAt` |
| `passwordresetttokens` | `auth/infrastructure/models/password-reset-token.model.ts` | `userId`, `tokenHash`, `expiresAt`, `usedAt` | userId/tokenHash indexes, TTL |
| `cars` | `cars/infrastructure/models/car.model.ts` | UUID `_id`, `ownerId`, make/model/year, fuelType, transmission, mileage, color, vin, licensePlate, engine, status, image, serviceInterval, identification | `ownerId` index; unique partial `{vin:1,ownerId:1}` where `vin != ''` |
| `carparts` | `cars/infrastructure/models/car-part.model.ts` | `_id = ${carId}:${partId}`, carId, ownerId, partId, status, replacedAt, mileageAtReplacement, notes | composite `_id`; carId index |
| `maintenances` | `cars/infrastructure/models/maintenance.model.ts` | `_id UUID`, carId, ownerId, type, title, cost, mileage, date, garage, category, notes, parts, nextServiceMileage | carId index |
| `vehicleconfigs` | `cars/infrastructure/models/vehicle-config.model.ts` | make/model/yearFrom/yearTo/engines/transmissions/market | — |
| `vincaches` | `cars/infrastructure/models/vin-cache.model.ts` | `vin`, `result: Mixed`, `source`, `createdAt` | unique vin; TTL `{createdAt:1}` 86400 s |

---

## 16. Testing

### 16.1 Runner and layout

`vitest.config.ts` (12 physical lines) sets `environment: 'node'`, `include: ['tests/**/*.test.ts']`, `setupFiles: ['./tests/setup/vitest.setup.ts']`, `testTimeout: 30000`, `hookTimeout: 30000`, and `fileParallelism: false` because integration suites share one Mongo database.

`tests/**` contains **18 files / 2,173 physical lines (1,832 nonblank)**: 2 setup files, 1 integration helper, 6 integration suites, 9 unit suites. There are **136 declared `it(...)` tests, all active** — 31 integration + 105 unit. No `.skip`, `.only`, `it.each`, or `test.each` exists. Verified result: `npm test` → **15 test files / 136 tests passing**.

| File | Physical lines | `describe` | `it` |
|---|---:|---:|---:|
| `tests/setup/vitest.setup.ts` | 28 | 0 | 0 |
| `tests/setup/integration.db.ts` | 20 | 0 | 0 |
| `tests/integration/helpers.ts` | 62 | 0 | 0 |
| `tests/integration/auth.login.test.ts` | 91 | 1 | 5 |
| `tests/integration/auth.me.test.ts` | 113 | 1 | 6 |
| `tests/integration/auth.register.test.ts` | 114 | 1 | 4 |
| `tests/integration/auth.refresh-logout.test.ts` | 119 | 1 | 6 |
| `tests/integration/auth.password-reset.test.ts` | 145 | 1 | 5 |
| `tests/integration/cars.decode-vin.test.ts` | 208 | 1 | 5 |
| `tests/unit/auth-token-issuer.test.ts` | 112 | 1 | 1 |
| `tests/unit/auth-validators.test.ts` | 82 | 2 | 9 |
| `tests/unit/decode-vin.use-case.test.ts` | 115 | 1 | 10 |
| `tests/unit/password-hasher.test.ts` | 31 | 1 | 4 |
| `tests/unit/user.entity.test.ts` | 104 | 1 | 11 |
| `tests/unit/car.entity.test.ts` | 162 | 1 | 20 |
| `tests/unit/car-part.entity.test.ts` | 179 | 1 | 16 |
| `tests/unit/maintenance.entity.test.ts` | 218 | 1 | 20 |
| `tests/unit/nhtsa-vin-decoder.test.ts` | 270 | 1 | 14 |

### 16.2 Setup and helpers

**`tests/setup/vitest.setup.ts`** assigns, in order:

```ts
process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET ||= 'test-access-secret-value-with-at-least-32-characters!!';
process.env.JWT_REFRESH_SECRET ||= 'test-refresh-secret-value-with-at-least-32-characters!';
process.env.ACCESS_TOKEN_EXPIRATION ||= '15m';
process.env.REFRESH_TOKEN_EXPIRATION ||= '7d';
process.env.PASSWORD_RESET_TOKEN_EXPIRATION ||= '15m';
process.env.ARGON2_MEMORY_COST ||= '4096';
process.env.ARGON2_TIME_COST ||= '1';
process.env.ARGON2_PARALLELISM ||= '1';
process.env.RATE_LIMIT_WINDOW_MS ||= '60000';
process.env.RATE_LIMIT_MAX ||= '100000';
process.env.MONGODB_TEST_URI ||= 'mongodb://127.0.0.1:27017/autivo_test';
process.env.MONGODB_URI = process.env.MONGODB_TEST_URI;
```

`NODE_ENV` and `MONGODB_URI` are hard overrides; every other value uses `||=`, so a developer’s existing values can leak into tests. Auth rate-limit env vars are not pinned here; safety relies on `createRateLimiter`’s `skip: () => env.nodeEnv === 'test'`.

**`tests/setup/integration.db.ts`** exports:

- `connectTestDatabase()` — connects only when `mongoose.connection.readyState === 0`, using `process.env.MONGODB_URI as string`.
- `clearTestDatabase()` — iterates `Object.values(mongoose.connection.collections)` and calls `deleteMany({})` on each. It does **not** drop collections/database, so indexes survive.
- `disconnectTestDatabase()` — disconnects only when `readyState !== 0`.

**`tests/integration/helpers.ts`** exports `VALID_PASSWORD = 'Sup3rSecret!Pass'`, `uniqueEmail(prefix = 'user')` (`${prefix}.${emailCounter}.${Date.now()}@autivo.test`, with module-level `emailCounter`), `buildTestApp()` (`createApp(buildContainer())`), and `registerUser(app, overrides)`. `registerUser` posts to `/api/v1/auth/register`, throws `registerUser helper failed: ${JSON.stringify(response.body)}` on non-201, and returns `{ userId, email, password, firstName, lastName, accessToken, refreshToken }`. The string fields are echoed from the **request payload**, not the response. `tests/unit/auth-validators.test.ts` imports `VALID_PASSWORD` from this integration helper — cross-layer test coupling.

All six integration suites use:

```ts
beforeAll(async () => { await connectTestDatabase(); app = buildTestApp(); });
beforeEach(async () => { await clearTestDatabase(); });
afterAll(async () => { await disconnectTestDatabase(); });
```

### 16.3 Integration suites (31 tests)

| Suite | Tests | Covered behavior / exact assertions |
|---|---:|---|
| `auth.login.test.ts` | 5 | Valid login returns 200, `tokenType:'Bearer'`, fresh refresh token, no `passwordHash`; wrong password → 401 `INVALID_CREDENTIALS`; unknown email yields the **same message** as wrong password; deactivated user (`UserModel.updateOne(..., { isActive:false })`) → 401 `INVALID_CREDENTIALS`; `{ email:'a@b.co' }` → 422 `VALIDATION_ERROR`. |
| `auth.me.test.ts` | 6 | Valid token → 200, exact default preferences `{ language:'en', distanceUnit:'km', currency:'TND' }`, ISO `createdAt`, no `passwordHash`/`argon2`; no token → 401 `AUTHENTICATION_REQUIRED`; garbage token → 401 `INVALID_ACCESS_TOKEN`; wrong-secret HS256 token → 401 `INVALID_ACCESS_TOKEN`; `expiresIn:-10` → 401 `ACCESS_TOKEN_EXPIRED`; deactivated user → 403 `ACCOUNT_INACTIVE`. Uses `JWT_AUDIENCE`/`JWT_ISSUER`. |
| `auth.register.test.ts` | 4 | 201 with normalized lowercase email, `isEmailVerified:false`, `isActive:true`, no hash leakage, token fields; duplicate email case-insensitively → 409 `EMAIL_ALREADY_EXISTS`; five invalid payload cases → 422 `VALIDATION_ERROR` with `details[]`; malformed JSON `'{"firstName": "Jane", '` → 400 `MALFORMED_JSON`. |
| `auth.refresh-logout.test.ts` | 6 | Rotation makes old refresh unusable (401 `REFRESH_TOKEN_REUSE_DETECTED`) and revokes the whole rotated chain; never-issued signed JWT → 401 `INVALID_REFRESH_TOKEN`; garbage token → 401 `INVALID_REFRESH_TOKEN`; stored `expiresAt` in the past → 401 `INVALID_REFRESH_TOKEN`; `{}` → 422 `VALIDATION_ERROR`; logout revokes the session, later refresh fails, second logout with `{}` is idempotent 200. |
| `auth.password-reset.test.ts` | 5 | `vi.spyOn(console,'log')` captures dev sink output and regex `/"token":"([^"]+)"/` extracts the raw token; known/unknown email responses are byte-identical; end-to-end reset changes password, old password → 401, new → 200, stale refresh → 401; reset token reuse → 401 `INVALID_PASSWORD_RESET_TOKEN`; unknown token → 401; weak password → 422 `VALIDATION_ERROR`. |
| `cars.decode-vin.test.ts` | 5 | Seeds `VinCacheModel` with full `FULL_RESULT` fixture (`BMW_VIN='5UXWX7C5XBA111111'`); asserts 9 extra string fields and exact values; 20 non-nullable string fields plus numeric `year`/`engineKw`/`displacementCc`; electric override carries `batteryKWh:'75'`, `electrificationLevel:'BEV'`; unauthenticated → 401; short VIN → 422. |

Notable integration gaps: no suites for cars CRUD, parts, maintenance, users, Google sign-in, uploads, or vehicle catalog; no two-user ownership/IDOR tests; no cache-miss HTTP decode test; no rate-limit 429 test; no wrong-audience/issuer JWT test.

### 16.4 Unit suites (105 tests)

| Suite | Tests | Representative assertions |
|---|---:|---|
| `auth-token-issuer.test.ts` | 1 | With in-memory fake services/repository: `tokenType:'Bearer'`, `accessTokenExpiresIn:900`, one stored session whose `tokenHash === sha256Hex(refreshToken)` and contains no raw token, signed claims `{ sub:'user-1', email:'user-1@autivo.test' }`. |
| `auth-validators.test.ts` | 9 | `registerSchema` normalize email, password rules (`uppercase`, `at least 8`), invalid email/names, optional preferences (`language:'ar', currency:'EUR'`) and rejection of `'es'`; `loginSchema` only requires password presence; `refreshSchema` token-like string; `resetPasswordSchema` strong password; `forgotPasswordSchema` trims/lowercases. |
| `decode-vin.use-case.test.ts` | 10 | Valid/normalized VIN delegates to `VinService`; length/charset/I-O-Q errors all `AppError` with `code:'INVALID_VIN_FORMAT'`, `statusCode:422`; numbers allowed; service errors propagate (`VIN_NOT_FOUND`). Exact messages and `details[]` are not asserted. |
| `password-hasher.test.ts` | 4 | `$argon2id$` prefix, no plaintext, verify true/false, unique salts, malformed stored hash → `false`. |
| `user.entity.test.ts` | 11 | Trim/lowercase email, UUID uniqueness, invalid email/name bounds, defaults `en/km/TND`, unsupported preferences rejected via `reconstruct`, no hash in `toPublic()`, immutable preference merge, hash rotation with plausible values, deactivate/reactivate. |
| `car.entity.test.ts` | 20 | Valid create/trim/uppercase VIN, length and field validation, status/fuel labels, flex_fuel, partial profile updates, mileage/status toggles, `toPersistence()` equal to `toPublic()`, reconstruct, `updatedAt` touch. |
| `car-part.entity.test.ts` | 16 | Composite `carId:partId`, all 30 valid IDs and 5 statuses, optional metadata, updateStatus metadata merge, timestamp assertions, persistence/public serialization, reconstruct. |
| `maintenance.entity.test.ts` | 20 | Full fixture, UUID regex, now/default nulls, trimming, title/cost/type validation, all 11 types, reconstruct, partial update, ISO public dates, defensive `parts` getter copy. |
| `nhtsa-vin-decoder.test.ts` | 14 | Stubs global `fetch`; checks `/DecodeVinValuesExtended/` + `format=json`, all mapped fields, missing→`''`, HEV vs BEV, extended numeric fields, flex-fuel secondary, placeholder normalization, null on undecodable/empty/failed/non-OK, `isAvailable()` always true. |

### 16.5 Test-quality findings

- `issueResetTokenAndGetIt()` in `auth.password-reset.test.ts` contains `return captured` inside `finally`, which **swallows assertion failures** from its own `try` block.
- Reset-token capture is coupled to the console logger’s exact JSON substring `"token":"..."`.
- `nhtsa-vin-decoder.test.ts` expects `fuelLabel:'flex fuel'` while `car.entity.ts`/integration fixtures use `'Flex Fuel'` — divergent contract not reconciled.
- Several `updatedAt` assertions use `toBeGreaterThanOrEqual`, so they pass even when `touch()` did not change the timestamp.
- Environment values other than `NODE_ENV`/`MONGODB_URI` use `||=`; tests are not fully hermetic.
- `clearTestDatabase()` does not drop indexes; stale schema state can survive runs.
- No tests for `NaN`/`Infinity` in `Maintenance.validateNonNegative`, negative part mileage, invalid `replacedAt` strings, third-party provider failures besides NHTSA, or any catalog endpoint.

---

## 17. Architecture review and known issues

### 17.1 Documentation drift

`ARCHITECTURE.md` states "Current scope: User + Authentication foundation only" and `IMPLEMENTATION.md` reports 45 source files / 51 tests / 8 endpoints. Actual: 133 source files, 136 tests, ~40 routes, plus cars/users/Google/Swagger/uploads. `typecheck-output.txt` contains a stale syntax error from `nhtsa-vehicle-catalog.service.ts` that no longer exists. No README, ADRs, deployment files, or CI configuration exist.

### 17.2 High-severity findings

1. **Non-atomic auth mutations.** `refresh.use-case.ts:29-53` performs find → reuse check → revoke → issue as separate writes; concurrent refreshes can both mint sessions and a crash between revoke and issue logs the user out. `reset-password.use-case.ts` similarly runs save → markUsed → revokeAll without a transaction.
2. **Authorization is convention, not enforced.** Ownership checks are repeated in ~12 use cases; `mongo-car.repository.ts:51-89` and `mongo-maintenance.repository.ts:34-36` accept unscoped IDs. A single omitted check becomes an IDOR.
3. **Layer violations.** `decode-vin.use-case.ts:2` imports infrastructure; `vehicle-catalog.controller.ts` imports concrete infrastructure and calls a repository directly; `mongo-vehicle-config.repository.ts:14` mixes external provider with persistence.
4. **Upload security.** Multer writes to disk (`car.routes.ts:136-142`, `user.routes.ts:161-167`) after authentication but before ownership/profile checks in controllers; a 403/404 or failed update leaves orphaned files; `MulterError` maps to 500; MIME type is client-declared with no magic-byte sniffing; local disk cannot scale to multiple replicas.
5. **Regex injection / ReDoS.** `vehicle-catalog.controller.ts` passes unvalidated query strings into `new RegExp` in `mongo-vehicle-config.repository.ts:35,46,99`.
6. **Non-atomic car-image replacement** and file cleanup only on the happy path (`car.controller.ts:59-90`).
7. **Car-part `carId` stripping.** `carPartIdParamSchema` validates only `partId`; `validate({ params })` replaces `req.params`, so controllers receive `carId === undefined` and repositories can operate on the wrong car; full chain in §17.6A.
8. **VIN route/docs mismatch.** The live unvalidated `POST /cars/decode-vin` is undocumented while a dead `GET /cars/decode-vin/{vin}` is advertised with the wrong response shape; see §17.6C.

### 17.3 Domain/application inconsistencies (from the exhaustive cars audit)

- Three different VIN rule sets: entity allows empty/any 17 chars; decode requires 17 alphanumeric excluding I/O/Q; Zod only caps length at 17.
- `Car.status` is never validated in the entity; `reconstruct()` bypasses validation in all three entities; `updateIdentification` has no validation.
- Reconstructing a `Car` without `identification` fabricates `confirmedByUser:true` and `confirmedAt: now`.
- `Maintenance.validateNonNegative` accepts `NaN`/`Infinity`; mileage/nextServiceMileage/date/parts are not entity-validated.
- `car-part.schema.ts` accepts arbitrary strings for `replacedAt`; `new Date(invalid)` → `RangeError` in `toISOString()` → 500 instead of 422.
- Null metadata cannot be cleared via upsert (`?? undefined` converts `null` to “no change”).
- Stale part metadata survives a status change back to `original`.
- `toPublic()` is not a safe shape for cars (includes `ownerId` and internal references); all car DTOs expose `ownerId`.
- `parts` arrays are exposed by reference; `identification` is exposed by reference.
- Empty patches still bump `updatedAt` (`update-car.use-case.ts:18-30`, `maintenance.entity.ts:158`).
- Unused code: `VinDecoderService`, `CarRepository.findByVin`, `deleteAllByCarId` (parts and maintenance), `MAINTENANCE_TYPE_LABELS`, `CatalogMake/CatalogModel`, `vin-decode.routes.ts`.
- No cascade when a car is deleted; orphaned parts/maintenance records remain.
- `as any` in `mongo-maintenance.repository.ts:9,15`; `save` ignores `matchedCount`.

### 17.4 Medium/low findings

- `container.ts` is a 60-import god composition root; split into per-module builders.
- Domain/application errors embed HTTP status codes; introduce boundary error mapping.
- Swagger JSDoc duplicates Zod schemas and has drifted (dead VIN route documented, live POST undocumented); `SWAGGER_ENABLED` defaults to true in production with `tryItOutEnabled`.
- Single IP-keyed write rate limiter shared across all routes; skipped in tests.
- No pagination on `GET /cars` / `GET /cars/:id/maintenance`.
- Module-level 24 h in-memory catalog cache is per-process and unbounded; no circuit breaker on external calls.
- Mongoose `autoIndex` relied upon rather than explicit index management/migrations.
- `env.ts` calls `process.exit` at import time; `cookie-parser` unused; all versions use caret ranges.
- `/health` is liveness only.

### 17.5 Recommended remediation order

1. Make refresh/reset atomic (conditional updates / transactions) and add concurrency tests.
2. Enforce tenancy in repositories; add two-user integration tests for every car/part/maintenance endpoint.
3. Restore layer boundaries: use cases for catalog, port for `VinService`, thin controllers, domain error mapping.
4. Harden uploads: storage port, authorization before file writes, cleanup on failure, content validation.
5. Reconcile docs (README, ADRs, generated API spec), add Dockerfile / test Mongo compose / CI.

### 17.6 Verified defect register from the module audits

**A. Car-part `carId` stripping (critical).** `carPartIdParamSchema` (`cars/application/dto/car-part.schema.ts:27-31`) declares only `partId`. `validate({ params })` (`shared/middleware/validate.middleware.ts:35`) does `Object.assign(req, { params: result.data })`, replacing the **whole** params object. It is applied at `cars/presentation/routes/car-part.routes.ts:110` (GET one), `:172` (PUT), and `:226` (DELETE). `CarPartController` then reads `req.params.carId` (`car-part.controller.ts:34,42,51`), which is now `undefined`.

Consequences:

- `GetCarPartStatusUseCase`, `UpsertCarPartStatusUseCase`, and `DeleteCarPartStatusUseCase` call `CarRepository.findById(undefined)`; `MongoCarRepository.findById` runs `CarModel.findById(undefined)` → `findOne({ _id: undefined })` → filter `{}` → **the first car in the collection**, so the ownership check is performed against the wrong car.
- `GET /cars/:carId/parts` (list) is unaffected because it has no `validate({ params })`.
- Upsert can create a part with `carId === undefined` and deterministic `_id = "undefined:<partId>"` via `MongoCarPartRepository.upsert` (`mongo-car-part.repository.ts:17-24`).
- Fix: include `carId` in the param schema, or merge validated fields into existing params instead of replacing them.

**B. Upload lifecycle (high).** `POST /cars/:id/image` (`car.routes.ts:136-142`) and `POST /users/me/avatar` (`user.routes.ts:161-167`) place `uploadCarImage` / `uploadAvatarImage` (multer disk writes) **after** `authenticate` + limiter but **before** the controller's ownership/profile lookup. Unauthenticated calls are rejected before a file is written, but a 403/404 or failed update leaves an orphaned file. The comment in `car.controller.ts:69` ("Resolve first so ownership is enforced before anything is written") is inaccurate because multer already wrote the file. `deleteLocalMedia` runs only on the happy path and has no rollback; `MulterError` (size/count) reaches the terminal handler as `500 INTERNAL_SERVER_ERROR` instead of 413/422; the MIME map trusts the client-declared `mimetype` with no magic-byte check; local disk is not shared across replicas.

**C. VIN and catalog (high).**

- The live `POST /api/v1/cars/decode-vin` (`app/routes.ts:67-72`) has no Zod validator and no Swagger annotation. The dead `vin-decode.routes.ts` (67 lines) still contributes Swagger docs for `GET /cars/decode-vin/{vin}` returning `data.decode`, while the real controller returns `data.{ vin, decoded, missingFields, suggestions, source, confidence }`.
- `NhtsaVehicleCatalogService.getModelsByMake()` returns `normalizeMakeName(Make_Name) + '-' + Model_Name` (e.g. `BMW-320d`), but local `VehicleConfig.model` values are bare model names. Because `MongoVehicleConfigRepository` prefers the external provider, `/vehicles/models` can emit values that never match `/vehicles/years` or `/vehicles/configurations` regex filters.
- `MongoVehicleConfigRepository` interpolates unvalidated query strings into ```new RegExp(`^${make}$`, 'i')``` and equivalent model expressions (`:35,47-48,99-100`) without escaping metacharacters → regex injection / ReDoS.
- `/vehicles/*` routes have no query Zod schema and no rate limiter; `/vehicles/specs` silently returns `{ specs: [] }` when VehDB is unconfigured or its request fails.
- `VinCacheDocumentProps._id` is a required `string`, but `vin-service.ts:55-59` upserts only `{ vin, result, source }`; cached `result: Mixed` is cast to `VinDecodeResult` with no validation; TTL is hard-coded `86400` seconds; cache read/write failures are swallowed; NHTSA `response.json()` can throw a raw `SyntaxError` that `VinService` only logs as a provider warning.

**D. Auth/users cross-cutting (high/medium).**

| Finding | Evidence |
|---|---|
| OAuth-only accounts get `VALIDATION_ERROR` instead of auth-appropriate errors | `user.entity.ts:187-194` `getPasswordHash()`; used by `login.use-case.ts:37`, `change-email.use-case.ts:27`, `change-password.use-case.ts:27` |
| Google sign-in fails when the Google profile has no surname | `google-sign-in.use-case.ts:39-40` passes `lastName \|\| ''`; `user.entity.ts:342-349` requires 2–40 chars |
| Preference VO invariant can be bypassed | `user-preferences.vo.ts:65-71` `update()` does not call `pickValue` |
| Google account linking collision | `user.model.ts` `googleId` is sparse but not unique; `linkGoogleAccount` has no collision check and overwrites `authProvider` |
| Silent save of missing users | `mongo-user.repository.ts` `updateOne(...).exec(); return user;` ignores `matchedCount` |
| Arbitrary avatar value through JSON PATCH | `user.validators.ts` accepts any string ≤512; `user.controller.ts` passes it to `updateProfile` |
| Email change keeps verified status | `user.entity.ts:234-237` does not clear `isEmailVerified` |
| Swagger response-schema drift | many `user.routes.ts` error responses use `$ref` directly on the response object; `/auth/google` omits 403/422 |

---

## 18. Operations and deployment gaps

- No `Dockerfile`, `docker-compose.yml`, `.github/` workflows, README, Makefile, process manager config, or health/readiness probe distinction.
- Integration tests require a locally running MongoDB at `127.0.0.1:27017`; CI must supply one.
- `dist/` is a stale build (newest 2026-09-30) and must be regenerated with `npm run build`.
- Uploaded media lives on local disk (`<cwd>/images`), which is ephemeral in containers and not shared between replicas.
- Swagger is enabled by default; `/docs-json` publicly enumerates the full API.
- Secrets are per-developer `.env` files; no rotation/secret-manager story.
- Observability is `morgan` + a zero-dependency console logger (debug suppressed in production); no correlation IDs, metrics, or structured logs.

---

## Appendix A — full file inventory with line counts

Counts are **physical lines** (blank lines included), measured directly from the current files on 2026-11-28.
Totals: `src/` = 133 files / 9,162 physical lines / 8,266 nonblank; `tests/` = 18 files / 2,173 physical lines / 1,832 nonblank.

```
FILE                                                                                LINES
src/app/app.ts                                                                         63
src/app/container.ts                                                                  251
src/app/routes.ts                                                                     114
src/app/server.ts                                                                      35
src/config/database.ts                                                                 30
src/config/env.ts                                                                     148
src/config/swagger/index.ts                                                           126
src/config/swagger/schemas.ts                                                         584
src/infrastructure/logging/logger.ts                                                   50
src/infrastructure/security/argon-password-hasher.ts                                   25
src/infrastructure/security/google-token-verifier.ts                                   45
src/infrastructure/security/jwt-access-token.service.ts                                55
src/infrastructure/security/jwt-refresh-token.service.ts                               69
src/modules/auth/application/dto/auth.dto.ts                                           51
src/modules/auth/application/services/auth-token-issuer.service.ts                     40
src/modules/auth/application/use-cases/forgot-password.use-case.ts                     45
src/modules/auth/application/use-cases/google-sign-in.use-case.ts                      54
src/modules/auth/application/use-cases/login.use-case.ts                               45
src/modules/auth/application/use-cases/logout.use-case.ts                              20
src/modules/auth/application/use-cases/refresh.use-case.ts                             55
src/modules/auth/application/use-cases/register.use-case.ts                            38
src/modules/auth/application/use-cases/reset-password.use-case.ts                      47
src/modules/auth/domain/repositories/password-reset-token.repository.ts                22
src/modules/auth/domain/repositories/refresh-token.repository.ts                       22
src/modules/auth/domain/services/token-service.port.ts                                 31
src/modules/auth/infrastructure/models/password-reset-token.model.ts                   28
src/modules/auth/infrastructure/models/refresh-token.model.ts                          29
src/modules/auth/infrastructure/repositories/mongo-password-reset-token.repository.ts   51
src/modules/auth/infrastructure/repositories/mongo-refresh-token.repository.ts         49
src/modules/auth/presentation/controllers/auth.controller.ts                           88
src/modules/auth/presentation/routes/auth.routes.ts                                   527
src/modules/auth/presentation/validators/auth.validators.ts                            54
src/modules/cars/application/dto/car-create.schema.ts                                  50
src/modules/cars/application/dto/car-part.dto.ts                                       31
src/modules/cars/application/dto/car-part.schema.ts                                    33
src/modules/cars/application/dto/car.dto.ts                                            66
src/modules/cars/application/dto/maintenance-create.schema.ts                          36
src/modules/cars/application/dto/maintenance.dto.ts                                    41
src/modules/cars/application/use-cases/create-car.use-case.ts                          62
src/modules/cars/application/use-cases/create-maintenance.use-case.ts                  47
src/modules/cars/application/use-cases/decode-vin.use-case.ts                          43
src/modules/cars/application/use-cases/delete-car-part-status.use-case.ts              22
src/modules/cars/application/use-cases/delete-car.use-case.ts                          17
src/modules/cars/application/use-cases/delete-maintenance.use-case.ts                  27
src/modules/cars/application/use-cases/get-car-part-status.use-case.ts                 24
src/modules/cars/application/use-cases/get-car-parts.use-case.ts                       24
src/modules/cars/application/use-cases/get-car.use-case.ts                             18
src/modules/cars/application/use-cases/get-maintenance.use-case.ts                     27
src/modules/cars/application/use-cases/list-cars.use-case.ts                           11
src/modules/cars/application/use-cases/list-maintenance.use-case.ts                    24
src/modules/cars/application/use-cases/update-car.use-case.ts                          70
src/modules/cars/application/use-cases/update-maintenance.use-case.ts                  44
src/modules/cars/application/use-cases/upsert-car-part-status.use-case.ts              53
src/modules/cars/domain/entities/car-part.entity.ts                                   140
src/modules/cars/domain/entities/car.entity.ts                                        349
src/modules/cars/domain/entities/maintenance.entity.ts                                220
src/modules/cars/domain/repositories/car-part.repository.ts                            13
src/modules/cars/domain/repositories/car.repository.ts                                 16
src/modules/cars/domain/repositories/maintenance.repository.ts                         14
src/modules/cars/domain/repositories/vehicle-config.repository.ts                      38
src/modules/cars/domain/services/vehicle-catalog-provider.interface.ts                 26
src/modules/cars/domain/services/vin-decoder.service.ts                                 5
src/modules/cars/domain/services/vin-provider.interface.ts                              7
src/modules/cars/domain/value-objects/car.enums.ts                                      5
src/modules/cars/domain/value-objects/maintenance.enums.ts                             29
src/modules/cars/domain/value-objects/part-status.vo.ts                                48
src/modules/cars/domain/value-objects/vin-decode-result.vo.ts                          41
src/modules/cars/infrastructure/models/car-part.model.ts                               37
src/modules/cars/infrastructure/models/car.model.ts                                    90
src/modules/cars/infrastructure/models/maintenance.model.ts                            50
src/modules/cars/infrastructure/models/vehicle-config.model.ts                         71
src/modules/cars/infrastructure/models/vin-cache.model.ts                              25
src/modules/cars/infrastructure/repositories/car-part.mapper.ts                        35
src/modules/cars/infrastructure/repositories/car.mapper.ts                             71
src/modules/cars/infrastructure/repositories/maintenance.mapper.ts                     45
src/modules/cars/infrastructure/repositories/mongo-car-part.repository.ts              34
src/modules/cars/infrastructure/repositories/mongo-car.repository.ts                   90
src/modules/cars/infrastructure/repositories/mongo-maintenance.repository.ts           41
src/modules/cars/infrastructure/repositories/mongo-vehicle-config.repository.ts       125
src/modules/cars/infrastructure/services/auto-dev-vin-decoder.ts                      136
src/modules/cars/infrastructure/services/nhtsa-normalizer.ts                           31
src/modules/cars/infrastructure/services/nhtsa-vehicle-catalog.service.ts             112
src/modules/cars/infrastructure/services/nhtsa-vin-decoder.ts                         167
src/modules/cars/infrastructure/services/vehdb-catalog.service.ts                     139
src/modules/cars/infrastructure/services/vin-service.ts                                64
src/modules/cars/presentation/controllers/car-part.controller.ts                       64
src/modules/cars/presentation/controllers/car.controller.ts                           107
src/modules/cars/presentation/controllers/maintenance.controller.ts                    74
src/modules/cars/presentation/controllers/vehicle-catalog.controller.ts               101
src/modules/cars/presentation/controllers/vin-decode.controller.ts                     51
src/modules/cars/presentation/routes/car-part.routes.ts                               231
src/modules/cars/presentation/routes/car.routes.ts                                    314
src/modules/cars/presentation/routes/maintenance.routes.ts                            272
src/modules/cars/presentation/routes/vehicle-catalog.routes.ts                         24
src/modules/cars/presentation/routes/vin-decode.routes.ts                              67
src/modules/cars/presentation/validators/car-part.validators.ts                         7
src/modules/cars/presentation/validators/car.validators.ts                              8
src/modules/cars/presentation/validators/maintenance.validators.ts                      2
src/modules/users/application/dto/user-preferences.schema.ts                           19
src/modules/users/application/dto/user-profile.dto.ts                                  33
src/modules/users/application/use-cases/change-email.use-case.ts                       42
src/modules/users/application/use-cases/change-password.use-case.ts                    40
src/modules/users/application/use-cases/get-user-profile.use-case.ts                   18
src/modules/users/application/use-cases/update-user-preferences.use-case.ts            25
src/modules/users/application/use-cases/update-user-profile.use-case.ts                31
src/modules/users/domain/entities/user.entity.ts                                      363
src/modules/users/domain/repositories/user.repository.ts                               14
src/modules/users/domain/value-objects/user-preferences.vo.ts                          88
src/modules/users/infrastructure/models/user.model.ts                                  70
src/modules/users/infrastructure/repositories/mongo-user.repository.ts                 77
src/modules/users/infrastructure/repositories/user.mapper.ts                           45
src/modules/users/presentation/controllers/user.controller.ts                         129
src/modules/users/presentation/routes/user.routes.ts                                  364
src/modules/users/presentation/validators/user.validators.ts                           29
src/shared/errors/app-error.ts                                                         24
src/shared/errors/common-errors.ts                                                     31
src/shared/errors/index.ts                                                              8
src/shared/middleware/authenticate.middleware.ts                                       48
src/shared/middleware/error-handler.middleware.ts                                      45
src/shared/middleware/not-found.middleware.ts                                          11
src/shared/middleware/rate-limit.middleware.ts                                         22
src/shared/middleware/upload.middleware.ts                                             60
src/shared/middleware/validate.middleware.ts                                           42
src/shared/security/google-token-verifier.port.ts                                      16
src/shared/security/password-hasher.port.ts                                             9
src/shared/storage/local-media.storage.ts                                              56
src/shared/types/authenticated-user.type.ts                                             4
src/shared/types/express.d.ts                                                          11
src/shared/utils/api-response.util.ts                                                  30
src/shared/utils/async-handler.util.ts                                                  9
src/shared/utils/crypto.util.ts                                                        11
src/shared/utils/duration.util.ts                                                      14
src/shared/validation/primitives.ts                                                    27
tests/integration/auth.login.test.ts                                                   91
tests/integration/auth.me.test.ts                                                     113
tests/integration/auth.password-reset.test.ts                                         145
tests/integration/auth.refresh-logout.test.ts                                         119
tests/integration/auth.register.test.ts                                               114
tests/integration/cars.decode-vin.test.ts                                             208
tests/integration/helpers.ts                                                           62
tests/setup/integration.db.ts                                                          20
tests/setup/vitest.setup.ts                                                            28
tests/unit/auth-token-issuer.test.ts                                                  112
tests/unit/auth-validators.test.ts                                                     82
tests/unit/car-part.entity.test.ts                                                    179
tests/unit/car.entity.test.ts                                                         162
tests/unit/decode-vin.use-case.test.ts                                                115
tests/unit/maintenance.entity.test.ts                                                 218
tests/unit/nhtsa-vin-decoder.test.ts                                                  270
tests/unit/password-hasher.test.ts                                                     31
tests/unit/user.entity.test.ts                                                        104
                                                                                    ----
src/ subtotal (133 files)                                                            9162
tests/ subtotal (18 files)                                                           2173
TOTAL (151 files)                                                                   11335
```

---

## Appendix B — error code catalog

| Code | Typical status | Source(s) |
|---|---|---|
| `VALIDATION_ERROR` | 422 | Zod `validate` middleware; entity `ValidationError`s |
| `MALFORMED_JSON` | 400 | `error-handler.middleware.ts:18` |
| `INVALID_FIELD_VALUE` | 422 | Mongoose `CastError` / `ValidationError` (`error-handler.middleware.ts:31,40`) |
| `UNAUTHORIZED` | 401 | default of `UnauthorizedError` |
| `AUTHENTICATION_REQUIRED` | 401 | authenticate middleware, controllers |
| `INVALID_CREDENTIALS` | 401 | `login.use-case.ts` |
| `INVALID_PASSWORD` | 401 | `change-email.use-case.ts`, `change-password.use-case.ts` |
| `INVALID_ACCESS_TOKEN`, `ACCESS_TOKEN_EXPIRED` | 401 | JWT access service |
| `INVALID_REFRESH_TOKEN`, `EXPIRED_REFRESH_TOKEN`, `REFRESH_TOKEN_REUSE_DETECTED` | 401 | JWT refresh service / refresh use case |
| `INVALID_PASSWORD_RESET_TOKEN` | 401 | reset-password use case |
| `INVALID_GOOGLE_TOKEN`, `GOOGLE_NO_EMAIL`, `GOOGLE_SIGN_IN_DISABLED` | 401/403 | Google verifier / controller |
| `ACCOUNT_INACTIVE` | 403 | authenticate middleware, profile use cases |
| `FORBIDDEN`, `ACCESS_DENIED` | 403 | car/part/maintenance use cases |
| `USER_NOT_FOUND` | 404 | user/car use cases |
| `CAR_NOT_FOUND`, `MAINTENANCE_NOT_FOUND` | 404 | car use cases |
| `ROUTE_NOT_FOUND` | 404 | not-found middleware |
| `EMAIL_ALREADY_EXISTS` | 409 | register, change-email, Mongo 11000 guard |
| `VIN_ALREADY_EXISTS_IN_GARAGE` | 409 | create-car, Mongo 11000 guard |
| `RATE_LIMIT_EXCEEDED` | 429 | rate-limit middleware |
| `INVALID_VIN_FORMAT`, `VIN_DECODE_FAILED` | 422 | decode use case, VinService |
| `MISSING_PARAMETER` | 422 | vehicle-catalog controller |
| `INTERNAL_SERVER_ERROR` | 500 | terminal error handler |

---

## Appendix C — dead code and inconsistencies

- `typecheck-output.txt` — stale build log, not source.
- `cookie-parser` dependency — installed, never imported.
- `src/modules/cars/presentation/routes/vin-decode.routes.ts` — never mounted; its Swagger docs describe a nonexistent GET route.
- `domain/services/vin-decoder.service.ts` — port defined, no implementations/consumers.
- `CarRepository.findByVin`, `CarPartRepository.deleteAllByCarId`, `MaintenanceRepository.deleteAllByCarId` — never called by application use cases.
- `MAINTENANCE_TYPE_LABELS`, `CatalogMake`, `CatalogModel` — exported, unused.
- Four self-referential `../../../cars/domain/...` import paths in part use cases.
- Malformed JSDoc in `vehicle-catalog-provider.interface.ts:19-20`.
- Duplicate defaults across Zod schemas, use cases, and entities (`status`, `image`, `serviceInterval`).
- `ARCHITECTURE.md` / `IMPLEMENTATION.md` describe an obsolete project phase.

---

*End of reference document. All sections are complete as of 2026-11-28; no placeholders remain.*
