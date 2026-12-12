# Autivo Backend — Implementation Report

> Companion to [`ARCHITECTURE.md`](./ARCHITECTURE.md). This document records **exactly what was built**: every file, every class, every method, every decision, every problem hit and how it was fixed — plus full verification evidence.

---

## Table of Contents

1. [Step 0 — Project Inspection](#step-0--project-inspection)
2. [Step 1 — Dependencies & Tooling](#step-1--dependencies--tooling)
3. [Step 2 — TypeScript & Build Configuration](#step-2--typescript--build-configuration)
4. [Step 3 — Environment Configuration (`src/config/env.ts`)](#step-3--environment-configuration)
5. [Step 4 — Database Layer (`src/config/database.ts`)](#step-4--database-layer)
6. [Step 5 — Logger (`src/infrastructure/logging/logger.ts`)](#step-5--logger)
7. [Step 6 — Shared Error System](#step-6--shared-error-system)
8. [Step 7 — Shared Utilities](#step-7--shared-utilities)
9. [Step 8 — Shared Validation Primitives](#step-8--shared-validation-primitives)
10. [Step 9 — Shared Middleware](#step-9--shared-middleware)
11. [Step 10 — Users Module](#step-10--users-module)
12. [Step 11 — Auth Module](#step-11--auth-module)
13. [Step 12 — Security Services (`src/infrastructure/security`)](#step-12--security-services)
14. [Step 13 — Application Wiring (`src/app`)](#step-13--application-wiring)
15. [Step 14 — Test Suite](#step-14--test-suite)
16. [Step 15 — Verification & Bugs Found/Fixed](#step-15--verification--bugs-foundfixed)
17. [Final File Inventory](#final-file-inventory)

---

## Step 0 — Project Inspection

Before writing anything, the existing scaffold was read end-to-end:

| Found | Disposition |
|---|---|
| `app.ts`, `server.ts`, `routes.ts` (health route only) | Preserved conceptually; migrated into target structure |
| `configs/env.js` (JS, manual required-var checks) | Rewritten as typed Zod-validated `config/env.ts` |
| `configs/database.ts` | Migrated to `config/database.ts`, `process.exit` removed from library code |
| `modules/users/domain/user.entity.ts` (class-based DDD learning entity) | **Style preserved** — rich class with private constructor + `create()`/`reconstruct()` factories — then extended to the full field set |
| No `tsconfig.json` | Created (build/typecheck were broken without it) |
| `vitest` referenced in `test` script but not installed | Installed |
| Junk deps `"mongo": "^0.1.0"`, unused `bcryptjs` | Removed |
| Weak placeholder secrets, URI without db name | Regenerated strong secrets, added db names |

Key decisions confirmed with the product owner before coding:

- **Refresh tokens → response body** (React Native first; cookies unreliable in RN networking).
- **Duplicate email on register → explicit `409 EMAIL_ALREADY_EXISTS`**; login/forgot/reset stay fully generic.
- **argon2** as the hashing implementation (bcryptjs removed).
- **Integration tests against real local MongoDB** (`autivo_test` database), not mongodb-memory-server.

---

## Step 1 — Dependencies & Tooling

```bash
npm uninstall bcryptjs mongo          # remove unused/junk packages
npm install express-rate-limit        # auth endpoint throttling
npm install -D vitest supertest @types/supertest   # test tooling
```

`package.json` scripts after the change:

```jsonc
"dev":        "tsx watch src/app/server.ts",     // preserved from original scaffold
"build":      "tsc -p tsconfig.build.json",      // emits dist/ (src only, no tests)
"start":      "node dist/app/server.js",
"typecheck":  "tsc --noEmit",                    // strict check over src + tests
"test":       "vitest run",
"test:watch": "vitest"
```

Secrets were generated with `crypto.randomBytes(48).toString('hex')` and written into `.env`; `.env` was added to a new `.gitignore`.

---

## Step 2 — TypeScript & Build Configuration

### `tsconfig.json` (base — IDE, typecheck, Vitest)

| Option | Value | Why |
|---|---|---|
| `target` / `lib` | `ES2022` | Node ≥20 features, native `crypto.randomUUID()` |
| `module` / `moduleResolution` | `NodeNext` | True ESM (`"type": "module"` in package.json); relative imports use `.js` extensions so emitted JS runs directly under Node |
| `strict` | true | Full strictness incl. `strictPropertyInitialization` |
| `noEmit` | true | Base config never emits |
| `esModuleInterop` | true | CJS default-import ergonomics (jsonwebtoken, argon2) |
| `skipLibCheck` | true | Faster checks; third-party d.ts noise suppressed |
| `noUnusedLocals` / `noUnusedParameters` / `noFallthroughCasesInSwitch` | true | Dead-code hygiene |
| `include` | `src`, `tests`, `vitest.config.ts` | Tests are typechecked too (this caught two test bugs later) |

### `tsconfig.build.json` (production emit)

Extends base; overrides `noEmit: false`, adds `rootDir: "src"`, `outDir: "dist"`, `sourceMap: true`, `include: ["src"]` — tests never reach production output.

### `vitest.config.ts`

```ts
environment: 'node'
include: ['tests/**/*.test.ts']
setupFiles: ['./tests/setup/vitest.setup.ts']   // pins env BEFORE any src import
testTimeout/hookTimeout: 30000                   // Mongo cold-start headroom
fileParallelism: false                           // integration files share one DB sequentially
```

---

## Step 3 — Environment Configuration

**File:** `src/config/env.ts`

A Zod schema validates `process.env` **once at boot**; the app refuses to start with a precise issue list instead of failing later mid-request.

| Schema field | Rule | Default |
|---|---|---|
| `NODE_ENV` | enum `development\|test\|production` | `development` |
| `PORT` | `z.coerce.number().int().positive()` | `5000` |
| `MONGODB_URI` | non-empty string | required |
| `MONGODB_TEST_URI` | optional string | — |
| `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` | min 32 chars each | required |
| `ACCESS_TOKEN_EXPIRATION` / `REFRESH_TOKEN_EXPIRATION` / `PASSWORD_RESET_TOKEN_EXPIRATION` | regex `/^\d+([smhd])$/` | `15m` / `7d` / `15m` |
| `ARGON2_MEMORY_COST` / `_TIME_COST` / `_PARALLELISM` | int minimums | `19456` / `2` / `1` (OWASP-tuned) |
| `RATE_LIMIT_WINDOW_MS` / `RATE_LIMIT_MAX` | coerced positive ints | `600000` / `100` |
| `CORS_ORIGIN` | string | `` (empty = deny cross-origin; `*` rejected in production) |

Exported surface:

```ts
export const env = {
  nodeEnv, isProduction, port,
  mongodbUri, mongodbTestUri,
  jwtAccessSecret, jwtRefreshSecret,
  accessTokenExpiration, refreshTokenExpiration, passwordResetTokenExpiration,
  argon2: { memoryCost, timeCost, parallelism },
  rateLimitWindowMs, rateLimitMax, corsOrigins,
} as const;
export type AppEnv = typeof env;
```

On failure: logs every `parsed.error.issues` path/message, then `process.exit(1)`.

---

## Step 4 — Database Layer

**File:** `src/config/database.ts`

| Function | Behavior |
|---|---|
| `connectDatabase(uri)` | `mongoose.connect(uri)`; logs `MongoDB connected [db=<name>]`; on failure logs and **throws** (the caller decides to exit — libraries shouldn't kill processes) |
| `disconnectDatabase()` | Guards on `readyState !== 0`, then `mongoose.disconnect()` — safe to call multiple times (used by graceful shutdown and tests) |

---

## Step 5 — Logger

**File:** `src/infrastructure/logging/logger.ts`

Zero-dependency leveled logger (no winston/pino needed yet):

| Internal helper | Role |
|---|---|
| `isEnabled(level)` | `debug` suppressed when `NODE_ENV === 'production'`; other levels always on |
| `serializeMeta(meta?)` | JSON-stringifies metadata; falls back to `[unserializable-meta]` |
| `write(level, message, meta?)` | Formats `[ISO-timestamp] [LEVEL] message {meta}`; routes to `console.log/warn/error` |

Public API:

| Method | Console sink | Notes |
|---|---|---|
| `logger.debug(msg, meta?)` | `console.log` | Dev/test only — carries the **dev-only reset-token sink** in non-production |
| `logger.info(msg, meta?)` | `console.log` | Startup/connection messages |
| `logger.warn(msg, meta?)` | `console.warn` | Reserved |
| `logger.error(msg, err?)` | `console.error` | If `err instanceof Error`, appends `.stack` |

---

## Step 6 — Shared Error System

### `src/shared/errors/app-error.ts`

```ts
export interface FieldIssue { field: string; message: string }

export class AppError extends Error {
  statusCode: number;   // HTTP status
  code: string;         // stable machine-readable identifier
  details?: FieldIssue[];
}
```

Constructor sets `name = new.target.name` (so subclasses log as their own class) and uses `Error.captureStackTrace?.(this, new.target)` to hide the factory frame.

### `src/shared/errors/common-errors.ts`

| Class | Status | Default code | Extra |
|---|---|---|---|
| `ValidationError` | 422 | `VALIDATION_ERROR` | accepts `details?: FieldIssue[]` |
| `UnauthorizedError` | 401 | `UNAUTHORIZED` | accepts custom `code` (every auth failure passes one) |
| `ForbiddenError` | 403 | `FORBIDDEN` | custom `code` (e.g. `ACCOUNT_INACTIVE`) |
| `NotFoundError` | 404 | `NOT_FOUND` | custom `code` (e.g. `USER_NOT_FOUND`) |
| `ConflictError` | 409 | `CONFLICT` | custom `code` (e.g. `EMAIL_ALREADY_EXISTS`) |

`src/shared/errors/index.ts` re-exports everything (single import site for consumers).

---

## Step 7 — Shared Utilities

### `api-response.util.ts`

| Method | Signature | Output |
|---|---|---|
| `sendSuccess<T>` | `(res, data, status = 200)` | `{ success: true, data }` |
| `sendError` | `(res, status, code, message, details?)` | `{ success: false, error: { code, message, details? } }` — `details` omitted when empty |

### `duration.util.ts`

`parseDurationSeconds(value)` — parses `"30s"/"15m"/"12h"/"7d"` into seconds via multipliers `{ s:1, m:60, h:3600, d:86400 }`; throws descriptive `Error` on bad format. Used by the container to convert env durations into numbers passed into services (keeps application code free of string-parsing).

### `crypto.util.ts`

| Method | Implementation | Used for |
|---|---|---|
| `generateOpaqueToken(byteLength = 48)` | `randomBytes(n).toString('base64url')` | password-reset tokens (384-bit entropy, URL-safe) |
| `sha256Hex(value)` | `createHash('sha256').update(value,'utf8').digest('hex')` | hashing refresh/reset tokens before storage |

### `async-handler.util.ts`

```ts
function asyncHandler(handler: AsyncRequestHandler): RequestHandler
// wraps handler so rejected promises are forwarded via next(error)
```
Belt-and-braces on top of Express 5's automatic async rejection forwarding — keeps behavior explicit and identical across route styles.

---

## Step 8 — Shared Validation Primitives

**File:** `src/shared/validation/primitives.ts` — single source of truth reused by every auth/users schema:

| Export | Rules |
|---|---|
| `emailSchema` | trim → lowercase → 5..254 chars → RFC-style email format |
| `strongPasswordSchema` | 8..128 chars; must contain `[a-z]`, `[A-Z]`, `[0-9]`, non-alphanumeric; each rule carries a human message surfaced in `error.details[]` |
| `personNameSchema(label)` | factory: trim, 2..40 chars, Unicode letters/apostrophes/hyphens/spaces allowed (`/^[\p{L}][\p{L}\p{M}'’. -]*$/u`) — supports Arabic/French names for the TND market |

---

## Step 9 — Shared Middleware

### `validate.middleware.ts` — `validate({ body?, query?, params? })`

Factory returning a `RequestHandler` that, per provided key:

1. `schema.safeParse(req[key])`.
2. Failure → throws `ValidationError('The submitted data is invalid', issues.map(...))` where each issue becomes `{ field: path.join('.') || key, message }` → serialized as `422 VALIDATION_ERROR` with `details[]`.
3. Success → **replaces** the original value with parsed (normalized!) data via `Object.assign(req, { [key]: result.data })`. Own-property assignment also safely shadows Express 5's getter-only `req.query`. Controllers therefore always consume clean typed input.

### `authenticate.middleware.ts` — `makeAuthenticateMiddleware(deps)`

Deps injected from the container: `{ accessTokenService, userRepository }`. Per request:

1. Header missing or not `Bearer …` → `UnauthorizedError('AUTHENTICATION_REQUIRED')`.
2. Slice token, `accessTokenService.verify(token)` → signature/expiry enforced (maps to `INVALID_ACCESS_TOKEN` / `ACCESS_TOKEN_EXPIRED`).
3. `userRepository.findById(claims.sub)` — **fresh DB load**, so deleted accounts can't ride an unexpired token → `USER_NOT_FOUND` (401).
4. `!user.isActive` → `ForbiddenError('ACCOUNT_INACTIVE')` (403).
5. Attach `req.user = { id, email }` (typed via `shared/types/express.d.ts` global augmentation) → `next()`.

Errors are caught and forwarded to `next(error)` for centralized handling.

### `error-handler.middleware.ts` — `errorHandlerMiddleware`

Centralized terminal handler (`ErrorRequestHandler`):

1. `error instanceof AppError` → respond with its own `statusCode/code/message/details`; additionally `logger.error` when status ≥ 500.
2. `SyntaxError` carrying `body` (body-parser's malformed-JSON signal) → `400 MALFORMED_JSON`.
3. Anything else → logged with stack, responds `500 INTERNAL_SERVER_ERROR` with a generic message. **No internals ever leak.**

### `not-found.middleware.ts`

Mounted after all routes: responds `404 ROUTE_NOT_FOUND` with `Route <METHOD> <originalUrl> was not found`.

### `rate-limit.middleware.ts` — `createRateLimiter(windowMs, max)`

Wraps `express-rate-limit`:

- `standardHeaders: 'draft-7'`, `legacyHeaders: false`
- `skip` when `NODE_ENV === 'test'` (tests stay deterministic)
- Custom `handler` emits our envelope: `429 RATE_LIMIT_EXCEEDED`

### Types augmentation

- `shared/types/authenticated-user.type.ts` — `interface AuthenticatedUser { id: string; email: string }`.
- `shared/types/express.d.ts` — `declare global { namespace Express { interface Request { user?: AuthenticatedUser } } }` so `req.user` is compile-time safe everywhere.

---

## Step 10 — Users Module

### Domain

#### `value-objects/user-preferences.vo.ts`

Single source of truth for preference universes:

```ts
LANGUAGE_VALUES      = ['en','fr','ar'] as const
DISTANCE_UNIT_VALUES = ['km','mi']      as const
CURRENCY_VALUES      = ['TND','EUR','USD'] as const
```

`pickValue(values, candidate, field, label)` — private helper; throws `ValidationError` listing allowed values when a candidate is unsupported.

**Class `UserPreferences`** (immutable value object):

| Static member | Behavior |
|---|---|
| `defaults()` | `en / km / TND` |
| `create(patch?)` | merges patch onto defaults **through `fromData`**, so runtime-invalid values throw even if they bypassed transport validation |
| `fromData(data)` | validates every field via `pickValue` |
| `update(patch)` | returns a **new instance** (immutability), untouched fields carried over |
| `toJSON()` | plain `{ language, distanceUnit, currency }` |
| `equals(other)` | structural comparison |

Private constructor ⇒ an invalid preference set cannot exist in memory.

#### `entities/user.entity.ts` — the `User` aggregate root

Data shapes:

| Interface | Purpose |
|---|---|
| `RegisterUserData` | input for `create()` (names, email, already-hashed password, optional avatar/preferences) |
| `ReconstructUserData` | full stored shape incl. timestamps (repository boundary) |
| `PublicUserData` | serialization shape — structurally **cannot contain `passwordHash`** |

Constants: `EMAIL_REGEX /^[^\s@]+@[^\s@]+\.[^\s@]+$/`, `EMAIL_MAX_LENGTH = 254`, `AVATAR_MAX_LENGTH = 512`.

All state lives behind private fields (`_id`, `_firstName`, `_lastName`, `_email`, `_passwordHash`, `_avatar`, `_isEmailVerified`, `_isActive`, `_preferences`, `_createdAt`, `_updatedAt`). Private constructor forces both factories.

**Factories**

| Factory | Detail |
|---|---|
| `static create(input)` | generates `id = crypto.randomUUID()` (stored as Mongo `_id` → stable across layers), validates + normalizes everything, `isEmailVerified=false`, `isActive=true`, `createdAt = updatedAt = now` |
| `static reconstruct(data)` | repository path; rebuilds via `UserPreferences.fromData` (validates persisted enums too) |

**Getters** — `id, firstName, lastName, fullName, email, getPasswordHash(), avatar, isEmailVerified, isActive, preferences, createdAt, updatedAt`. Note the deliberate asymmetry: plain properties are read-only exposure, while the sensitive hash is exposed through an explicit `getPasswordHash()` method so any usage greps loudly.

**Behavior methods** (each calls private `touch()` → `updatedAt = new Date()`):

| Method | Guard rails |
|---|---|
| `changeEmail(newEmail)` | normalize+validate (trim/lowercase/regex/length) |
| `updateProfile({firstName?, lastName?, avatar?})` | per-field validation, partial merge |
| `changePasswordHash(newHash)` | rejects falsy or `< 20` chars (protects against storing plaintext/garbage) |
| `updatePreferences(patch)` | delegates to immutable VO update |
| `markEmailVerified()` | flips flag |
| `deactivate()` / `reactivate()` | lifecycle transitions |

**Serialization**

| Method | Contents |
|---|---|
| `toPersistence()` | full shape incl. hash — repositories/mappers only |
| `toPublic()` | everything **except** the hash — the only shape DTOs may consume |

**Private validators**: `normalizeAndValidateEmail` (trim/lowercase/regex/max-length, throws `ValidationError` with `field: 'email'`), `validateName(name,label,field)` (2–40 chars), `validateAvatar` (null/empty→null, ≤512).

#### `repositories/user.repository.ts`

```ts
interface UserRepository {
  findById(id: string): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  create(user: User): Promise<User>;
  save(user: User): Promise<User>;
}
```
Four lean operations — exactly what current use cases need (rule: no speculative abstraction).

### Application

| File | Content |
|---|---|
| `dto/user-preferences.schema.ts` | Zod object with `z.enum(LANGUAGE_VALUES)` etc., all optional; type exported. Enums imported **from the VO** — one source of truth |
| `dto/user-profile.dto.ts` | `UserProfileDto` (dates as ISO strings) + `toUserProfileDto(user)` mapping through `user.toPublic()` — the hash physically cannot cross |
| `use-cases/get-user-profile.use-case.ts` | `GetUserProfileUseCase.execute(userId)`: `findById` → `404 USER_NOT_FOUND`; `!isActive` → `403 ACCOUNT_INACTIVE`; returns profile DTO |

### Infrastructure

#### `models/user.model.ts`

| Schema detail | Rationale |
|---|---|
| `_id: String` | stores the domain-generated UUID — identity stays stable domain↔DB |
| `email` | `required, unique, lowercase, trim` — the unique index is the **race-condition backstop** for duplicate registrations |
| `passwordHash` | `select: false` — never fetched unless explicitly requested |
| `preferences.*` | `enum` arrays spread from the domain VO; server-side defaults `en/km/TND` |
| options | `timestamps: true`, `versionKey: false` |

Exports `UserDocumentProps`, `UserDocument = HydratedDocument<UserDocumentProps>`, `UserModel`.

#### `repositories/user.mapper.ts`

| Function | Direction |
|---|---|
| `toDomainEntity(document)` | doc → `User.reconstruct({...})` (normalizes `avatar ?? null`) |
| `toNewDocument(user)` | `user.toPersistence()` → insertable props |

#### `repositories/mongo-user.repository.ts` — `MongoUserRepository implements UserRepository`

| Method | Behavior |
|---|---|
| `findById(id)` | `findById(id).select('+passwordHash')` — explicitly overrides select:false; map or `null` |
| `findByEmail(email)` | defensive `trim().toLowerCase()` before query; same hydration |
| `create(user)` | `UserModel.create(toNewDocument(user))`; **catches duplicate-key `code === 11000` → `ConflictError('EMAIL_ALREADY_EXISTS')`** (two simultaneous registrations resolve deterministically); re-throws anything else |
| `save(user)` | `updateOne({_id}, {$set: …all mutable fields…, updatedAt})`; same 11000 guard; returns the entity |

`isDuplicateKeyError(error)` — duck-typed `'code' in error && code === 11000` check.

---

## Step 11 — Auth Module

### Domain contracts

#### `services/token-service.port.ts`

```ts
interface AccessTokenService {
  sign(claims: AccessTokenClaims /* {sub, email} */): Promise<string>;
  verify(token: string): Promise<AccessTokenClaims>;   // throws mapped UnauthorizedErrors
}
interface RefreshTokenService {
  issue(userId): Promise<IssuedRefreshToken /* {token, jti, expiresAt} */>;
  verify(token): Promise<RefreshTokenPayload /* {sub, jti, exp} */>;
}
```
Domain/application see only these shapes — `jsonwebtoken` appears nowhere above the infrastructure folder.

#### `repositories/refresh-token.repository.ts`

```ts
interface RefreshTokenSession { id, userId, tokenHash, expiresAt, revokedAt: Date|null, createdAt }
interface RefreshTokenRepository {
  create(data: {userId, tokenHash, expiresAt});
  findByTokenHash(tokenHash);
  revokeById(id);
  revokeAllForUser(userId, exceptId?);
}
```

#### `repositories/password-reset-token.repository.ts`

Analogous: `create / findByTokenHash / markUsed(id) / invalidateAllForUser(userId)` over records `{id, userId, tokenHash, expiresAt, usedAt, createdAt}`.

### Application

#### `dto/auth.dto.ts`

Results: `AuthTokensDto { accessToken, refreshToken, tokenType:'Bearer', accessTokenExpiresIn, refreshTokenExpiresAt(ISO) }`, `AuthResultDto { user, tokens }`.
Commands (transport-validated upstream): `RegisterCommand` (incl. optional `preferences`), `LoginCommand`, `RefreshCommand`, `LogoutCommand`, `ForgotPasswordCommand`, `ResetPasswordCommand`.

#### `services/auth-token-issuer.service.ts` — `AuthTokenIssuer`

Shared collaborator injected into register/login/refresh (DRY token minting):

```
issue(userId, email):
 1. accessToken  ← accessTokenService.sign({sub: userId, email})
 2. issued       ← refreshTokenService.issue(userId)
 3. refreshTokenRepository.create({ userId, tokenHash: sha256Hex(issued.token), expiresAt })
    └─ ONLY the hash is persisted; a DB leak yields nothing usable
 4. return AuthTokensDto (accessTokenExpiresIn from injected ttl; refreshTokenExpiresAt ISO)
```

#### Use cases (all constructor-injected, zero framework imports)

**`register.use-case.ts` — `RegisterUseCase(users, hasher, issuer)`**
1. `findByEmail(email)` exists → `ConflictError('EMAIL_ALREADY_EXISTS')`.
2. `hasher.hash(password)` — plaintext never leaves this scope.
3. `User.create({...})` — domain normalization/invariants.
4. `users.create(user)` — unique index race guard still armed (11000→409).
5. `issuer.issue(createdUser.id, createdUser.email)` → returns `{ user: profileDto, tokens }` (**201 auto-login**).

**`login.use-case.ts` — `LoginUseCase(users, hasher, issuer)`**
- Private `equalizeTiming(password)`: lazily memoizes ONE dummy argon2 hash (input seeded with timestamp+random) and verifies against it — unknown-email and deactivated-account paths cost the same CPU time as real verifications, defeating timing-based account enumeration.
- Flow: user found & active? → `verify(command.password, user.getPasswordHash())`; any miss → uniform `401 INVALID_CREDENTIALS`. Success → `issuer.issue(...)`.

**`refresh.use-case.ts` — `RefreshTokensUseCase(refreshSvc, refreshRepo, users, issuer)`** — rotation with theft response:
1. `refreshTokenService.verify(token)` — JWT-level errors map to `EXPIRED_REFRESH_TOKEN` / `INVALID_REFRESH_TOKEN` (401).
2. `session ← repo.findByTokenHash(sha256(presented))`; none → `INVALID_REFRESH_TOKEN`.
3. **Reuse detection**: `session.revokedAt` set → `repo.revokeAllForUser(session.userId)` then `REFRESH_TOKEN_REUSE_DETECTED` — a replayed token nukes every session of that user.
4. Integrity checks: `session.userId !== payload.sub` or stored `expiresAt <= now` → revoke this session, `INVALID_REFRESH_TOKEN`.
5. Fresh user load (revives-email-in-new-token + blocks deactivated/deleted accounts) → else revoke + generic 401.
6. Rotate: `revokeById(old)` → `issuer.issue(fresh pair)`.

**`logout.use-case.ts` — `LogoutUseCase(refreshRepo)`**
Idempotent by design: missing token → silent success; otherwise revoke the matching non-revoked session. End state ("no live session") identical regardless of input validity.

**`forgot-password.use-case.ts` — `ForgotPasswordUseCase(deps)`**
Deps: `{ userRepository, passwordResetTokenRepository, resetTokenTtlSeconds, onResetTokenIssued? }` — the raw token leaves the use case **only** through the injected callback (composition root wires it to `logger.debug` outside production; later the email service). Flow: normalize email; silently return unless user exists **and** isActive; `invalidateAllForUser` (previous links die); `generateOpaqueToken()` → store `sha256` hash + expiry; invoke sink.

**`reset-password.use-case.ts` — `ResetPasswordUseCase(users, hasher, resetRepo, refreshRepo)`**
1. `record ← findByTokenHash(sha256(token))`.
2. Usable = exists ∧ `usedAt === null` ∧ not expired — else `401 INVALID_PASSWORD_RESET_TOKEN`.
3. User must exist & be active — same generic error (no oracle).
4. `hasher.hash(newPassword)` → `user.changePasswordHash(...)` → `users.save(user)`.
5. `resetRepo.markUsed(record.id)` — single-use enforcement.
6. `refreshRepo.revokeAllForUser(user.id)` — every pre-reset session dies.

### Infrastructure

| File | Key points |
|---|---|
| `models/refresh-token.model.ts` | `{userId(idx), tokenHash(unique idx), expiresAt, revokedAt}`; `timestamps:{createdAt:true, updatedAt:false}`; **TTL index** `{expiresAt:1},{expireAfterSeconds:0}` lets Mongo garbage-collect dead sessions |
| `models/password-reset-token.model.ts` | Same pattern + `usedAt` |
| `repositories/mongo-refresh-token.repository.ts` | Implements the four contract ops; `revoke*` use conditional updates (`revokedAt: null` filter) so revocation is race-safe and idempotent; `revokeAllForUser(userId, exceptId?)` supports `$ne` exclusion |
| `repositories/mongo-password-reset-token.repository.ts` | `create/findByTokenHash/markUsed/invalidateAllForUser` via conditional `updateOne/updateMany` |

### Presentation

#### `validators/auth.validators.ts`

| Schema | Composition |
|---|---|
| `registerSchema` | `personNameSchema('First name')` + `personNameSchema('Last name')` + `emailSchema` + `strongPasswordSchema` + `userPreferencesSchema.optional()` |
| `loginSchema` | `emailSchema` + password presence-only (min 1, max 128) — strength rules must NOT run on login |
| `refreshSchema` | `refreshToken`: 20..4096 chars |
| `logoutSchema` | same, `.optional()` (empty-body logout valid) |
| `forgotPasswordSchema` | `emailSchema` |
| `resetPasswordSchema` | token (20..256) + `strongPasswordSchema` — policy enforced on reset too |

Each exports an inferred `type ...Input` consumed by the controller casts.

#### `controllers/auth.controller.ts` — thin adapter (arrow-property methods, no `this` binding pitfalls)

| Method | Delegates to | Response |
|---|---|---|
| `register` | RegisterUseCase | `201 { user, tokens }` |
| `login` | LoginUseCase | `200 { user, tokens }` |
| `me` | GetUserProfileUseCase (users module public contract) | guards `req.user?.id` else `AUTHENTICATION_REQUIRED`; `200 { user }` |
| `refresh` | RefreshTokensUseCase | `200 { tokens }` |
| `logout` | LogoutUseCase | `200 { message }` |
| `forgotPassword` | ForgotPasswordUseCase | `200` — wording identical whether or not the account exists |
| `resetPassword` | ResetPasswordUseCase | `200 { message }` |

#### `routes/auth.routes.ts` — `buildAuthRouter({controller, authenticate, rateLimiter})`

Uniform chain per mutation endpoint: `router.post(path, rateLimiter, validate({body}), asyncHandler(controller.x))`; `GET /me` uses only `authenticate`.

| Route | Chain |
|---|---|
| `POST /register` | limiter → validate → controller |
| `POST /login` | limiter → validate → controller |
| `GET /me` | authenticate → controller |
| `POST /refresh` | limiter → validate → controller |
| `POST /logout` | limiter → validate(optional body) → controller |
| `POST /forgot-password` | limiter → validate → controller |
| `POST /reset-password` | limiter → validate → controller |

---

## Step 12 — Security Services

### `argon-password-hasher.ts` — implements `PasswordHasher`

| Method | Detail |
|---|---|
| `hash(plain)` | `argon2.hash(plain, { type: argon2.argon2id, memoryCost, timeCost, parallelism })` — parameters from validated env |
| `verify(plain, hash)` | `argon2.verify(hash, plain)`; wrapped so a **malformed/corrupted stored hash resolves to `false`** instead of a 500 |

Per-hash salts are inherent to argon2 — identical passwords produce different hashes.

### `jwt-access-token.service.ts` — implements `AccessTokenService`

Exports shared constants `JWT_ISSUER = 'autivo-api'`, `JWT_AUDIENCE = 'autivo-clients'` (pinned on both sides).

| Method | Detail |
|---|---|
| `sign({sub, email})` | payload `{ email }`, registered claims: `subject=sub`, `audience`, `issuer`, `algorithm:'HS256'`, `expiresIn: ttlSeconds` (number → avoids string-TTL type friction) |
| `verify(token)` | `jwt.verify` with `algorithms:['HS256']` **allow-list**, audience & issuer pinned. `jwt.TokenExpiredError` → `401 ACCESS_TOKEN_EXPIRED`; anything else → `401 INVALID_ACCESS_TOKEN`. Private `mapPayload` re-validates `sub`/`email` are strings before trusting them |

### `jwt-refresh-token.service.ts` — implements `RefreshTokenService`

Separate secret (`JWT_REFRESH_SECRET`). Payload carries `jti` (UUID) tying the signed JWT to its DB session row.

| Method | Detail |
|---|---|
| `issue(userId)` | `jti = randomUUID()`; signs `{ jti }` with `subject`, aud/iss, HS256, refresh TTL; returns `{ token, jti, expiresAt: now+ttl*1000 }` |
| `verify(token)` | same strict verification; returns `{ sub, jti, exp }` after shape validation; maps expiry → `EXPIRED_REFRESH_TOKEN`, structure failures → `INVALID_REFRESH_TOKEN` (pre-thrown `UnauthorizedError`s pass through untouched) |

---

## Step 13 — Application Wiring

### `app/container.ts` — composition root (the ONLY instantiation site)

`buildContainer()` order:

1. Parse env durations → `accessTokenTtlSeconds / refreshTokenTtlSeconds / resetTokenTtlSeconds`.
2. Security services: `ArgonPasswordHasher`, `JwtAccessTokenService(secret, ttl)`, `JwtRefreshTokenService(otherSecret, ttl)`.
3. Users module: `MongoUserRepository` → `GetUserProfileUseCase`.
4. Auth persistence: `MongoRefreshTokenRepository`, `MongoPasswordResetTokenRepository`.
5. `AuthTokenIssuer({ access, refresh, refreshRepo, accessTokenTtlSeconds })`.
6. Seven use cases wired with their collaborators; `ForgotPasswordUseCase` receives the dev sink:
   ```ts
   onResetTokenIssued: ({ email, token, expiresAt }) => {
     if (!env.isProduction) logger.debug(`[dev-only] Password reset token issued for ${email}`, { token, expiresAt });
   }
   ```
7. Presentation: `AuthController({...7 use cases})`, `makeAuthenticateMiddleware({accessTokenService, userRepository})`, `createRateLimiter(env.rateLimitWindowMs, env.rateLimitMax)`.

Returns `{ controller, authenticate, rateLimiter }`; `export type Container = ReturnType<typeof buildContainer>`.

### `app/routes.ts` — `buildApiRouter(container)`

- `GET /health` → `{ status:'up', service:'autivo-backend', timestamp }` in the standard envelope.
- `apiRouter.use('/auth', buildAuthRouter(container))`.
- Comment marks where `/vehicles`, `/maintenance`, `/shops`… will mount.

### `app/app.ts` — `createApp(container)`

Pipeline in exact order:

| # | Middleware | Why |
|---|---|---|
| 1 | `app.disable('x-powered-by')` | Express stamps an `X-Powered-By: Express` header by default — free technology fingerprinting for attackers. Disabling removes that signal (defense-in-depth alongside helmet) |
| 2 | `helmet()` | Secure header baseline |
| 3 | `cors({ origin: env.corsOrigins })` | Parsed allowlist; empty value emits no CORS headers at all, `*` → `origin:true` (reflect), and production refuses to boot on `*` |
| 4 | `express.json({ limit: '16kb' })` | Small cap blunts oversized-payload abuse |
| 5 | `express.urlencoded({extended:true})` | Form posts |
| 6 | `express.static('public')` | preserved from the original scaffold |
| 7 | `morgan('dev', { skip: () => env.nodeEnv === 'test' })` | preserved; silenced in tests |
| 8 | `app.use('/api/v1', buildApiRouter(container))` | versioned API root |
| 9 | `notFoundMiddleware` | unmatched routes |
| 10 | `errorHandlerMiddleware` | terminal, centralized |

### `app/server.ts`

```
bootstrap():
  await connectDatabase(env.mongodbUri)
  container = buildContainer(); app = createApp(container)
  server = app.listen(env.port, …log)
  SIGINT/SIGTERM → server.close() → disconnectDatabase() → exit(0)
bootstrap().catch(err → logger.error('Failed to start Autivo API', err) → process.exit(1))
```

Legacy scaffold (`src/app/configs/*`, old `src/app/modules/*`) deleted after migration.

---

## Step 14 — Test Suite

### Setup

- `tests/setup/vitest.setup.ts` — runs before every test file; pins `NODE_ENV=test`, 32+-char test secrets, cheap argon2 params (`4096/1/1`) for speed, huge rate-limit ceiling, and **forces `MONGODB_URI` to `autivo_test`** so tests can never touch development data.
- `tests/setup/integration.db.ts` — `connectTestDatabase / clearTestDatabase (deleteMany on every collection) / disconnectTestDatabase`.
- `tests/integration/helpers.ts` — `buildTestApp()` (full app via container), `uniqueEmail()`, `VALID_PASSWORD`, `registerUser(app, overrides)` returning ids + both tokens.

### Unit tests (no DB — proof of architecture rule 9)

| File | Cases (count) |
|---|---|
| `user.entity.test.ts` | email normalization; unique ids; invalid emails rejected; name bounds; preference defaults `en/km/TND`; explicit prefs; corrupted-persisted-preferences rejection (cast simulates bypassing transport); `toPublic()` contains no `argon2id` trace; immutable pref merge; hash-rotation guard (`<20` chars rejected); deactivate/reactivate (11) |
| `password-hasher.test.ts` | `$argon2id$` prefix & plaintext absence; correct/wrong verify; unique salts for identical passwords; malformed hash → false (4) |
| `auth-validators.test.ts` | register happy-path + email lowercased; weak-password message mentions *uppercase*; short-password *at least 8*; bad email / empty name; optional prefs accepted, `es` rejected; login presence-only password; refresh token shape; reset enforces strong policy; forgot normalizes email (9) |
| `auth-token-issuer.test.ts` | fake access/refresh services + in-memory repo: persists **only** `sha256Hex(raw)` (never the raw token), Bearer/ttl fields, access claims `{sub,email}` (1) |

### Integration tests (black-box via supertest against real local Mongo)

| File | Scenarios |
|---|---|
| `auth.register.test.ts` | 201 success (normalized email, stored prefs, `isEmailVerified:false`, tokens present, **no `argon2` substring anywhere** in payload); duplicate email case-insensitive → `409 EMAIL_ALREADY_EXISTS`; five invalid payloads → `422 VALIDATION_ERROR` + non-empty `details[]`; malformed JSON → `400 MALFORMED_JSON` (4 tests) |
| `auth.login.test.ts` | 200 with uppercase email + fresh tokens; wrong password → generic 401; unknown vs wrong-password produce **byte-identical error bodies** (anti-enumeration); deactivated account → same generic 401; missing password → 422 (5) |
| `auth.me.test.ts` | 200 profile (defaults, ISO dates, no hash); no token → `AUTHENTICATION_REQUIRED`; garbage token → `INVALID_ACCESS_TOKEN`; wrong-secret forged JWT → `INVALID_ACCESS_TOKEN`; expired JWT (signed `expiresIn:-10`) → `ACCESS_TOKEN_EXPIRED`; deactivated + valid token → `403 ACCOUNT_INACTIVE` (6) |
| `auth.refresh-logout.test.ts` | rotation issues a different refresh token; replaying the rotated token → `REFRESH_TOKEN_REUSE_DETECTED`; the newer token dies too (cascade revoke-all); well-formed but never-issued refresh JWT → `INVALID_REFRESH_TOKEN`; garbage token → 401; DB-expired session (JWT still valid) → 401; empty refresh body → 422; logout → subsequent refresh 401; second logout idempotent 200 (6) |
| `auth.password-reset.test.ts` | forgot-password byte-identical for known/unknown emails; end-to-end reset (token captured from the dev log sink) — old password 401, new password 200, pre-reset refresh token revoked; token reuse → `INVALID_PASSWORD_RESET_TOKEN`; unknown token → 401; weak new password → 422 (5) |

**Total: 51 tests, 9 files — all passing.**

---

## Step 15 — Verification & Bugs Found/Fixed

### Gates

| Gate | Command | Result |
|---|---|---|
| Typecheck | `npm run typecheck` | clean |
| Production build | `npm run build` | emits `dist/` |
| Test suite | `npm run test` | **9 files / 51 tests green** |
| Live smoke | booted `node dist/app/server.js`, drove the API with a scripted `curl.exe` harness | **30/30 checks PASS** |

The live harness exercised: health envelope → register (prefs + normalized email + leak scan) → duplicate 409 → invalid 422 → malformed JSON 400 → login (+uppercase email) → wrong-password/unknown-email identical 401s → `/me` with no/garbage/valid tokens → refresh rotation → reuse detection → cascade revocation → logout + idempotency → forgot/reset end-to-end (dev-log token capture, single-use enforcement, old-password rejection, new-password login) → unknown-route 404.

### Problems encountered and how each was resolved

| # | Symptom | Root cause | Fix |
|---|---|---|---|
| 1 | First `typecheck`: ~12 errors | Relative paths off by one level in domain files; repos constructed with args they don't take; `AppError` imported `import type` then used in `instanceof`; mongoose inferred docs lacked `createdAt` (timestamps configured via options, not props); mapper assigning `string` to union-typed prefs; `jwt.sign({},…)` picked a callback overload | Corrected `../` depth; dropped ctor args (models imported at module scope); value-imported `AppError`; added explicit `createdAt` to model prop interfaces; typed model prefs with VO unions (`Language/DistanceUnit/Currency`); refresh payload changed to `{ jti }` |
| 2 | Compiled server crashed at boot: *"jsonwebtoken does not provide an export named TokenExpiredError"* | `jsonwebtoken` is CommonJS; Node's ESM loader can't statically detect its named exports (Vitest's interop had masked it) | Switched to default-import property access: `import jwt from 'jsonwebtoken'` + `instanceof jwt.TokenExpiredError` in both token services |
| 3 | Two test-file type errors surfaced once `tsconfig.json` began including `tests/` | `it.each` tuple typing friction; intentionally-corrupt preference literal violated the union type | Replaced `it.each` with an explicit loop over `{name, body}` cases; corrupt-data test now goes through `as unknown as Parameters<typeof User.reconstruct>[0]` (honest "simulating tampered storage" cast) |
| 4 | Live-run: every JSON-bodied request returned `MALFORMED_JSON` | PowerShell 5.1 mangles embedded double quotes when passing inline JSON arguments to native exes | Harness rewritten to write request bodies to temp files and send via `curl.exe --data-binary @file` (app itself was correct — proven by the supertest suite) |

---

## Final File Inventory

```
Root: tsconfig.json · tsconfig.build.json · vitest.config.ts · .env · .gitignore · ARCHITECTURE.md · IMPLEMENTATION.md

src/app            app.ts · server.ts · routes.ts · container.ts
src/config         env.ts · database.ts
src/infrastructure logging/logger.ts · security/{argon-password-hasher, jwt-access-token.service, jwt-refresh-token.service}.ts
src/modules/users  domain/{entities/user.entity, value-objects/user-preferences.vo, repositories/user.repository}
                   application/dto/{user-profile.dto, user-preferences.schema} · application/use-cases/get-user-profile.use-case
                   infrastructure/models/user.model · infrastructure/repositories/{mongo-user.repository, user.mapper}
src/modules/auth   domain/services/token-service.port · domain/repositories/{refresh-token, password-reset-token}.repository
                   application/dto/auth.dto · application/services/auth-token-issuer.service
                   application/use-cases/{register, login, refresh, logout, forgot-password, reset-password}.use-case
                   infrastructure/models/{refresh-token, password-reset-token}.model
                   infrastructure/repositories/{mongo-refresh-token, mongo-password-reset-token}.repository
                   presentation/validators/auth.validators · presentation/controllers/auth.controller · presentation/routes/auth.routes
src/shared         errors/{app-error, common-errors, index}
                   middleware/{authenticate, validate, error-handler, not-found, rate-limit}.middleware
                   security/password-hasher.port · types/{authenticated-user.type, express.d.ts}
                   utils/{api-response.util, async-handler.util, crypto.util, duration.util} · validation/primitives

tests              setup/{vitest.setup, integration.db} · integration/helpers
                   unit/{user.entity, password-hasher, auth-validators, auth-token-issuer}.test
                   integration/{auth.register, auth.login, auth.me, auth.refresh-logout, auth.password-reset}.test
```

**Totals:** 45 source files, 12 test files, 51 automated tests, 8 endpoints, 30 live checks — zero known defects outstanding.
