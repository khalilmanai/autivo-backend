# Autivo Backend — Architecture

> Modular Monolith inspired by DDD + Clean/Hexagonal Architecture.
> Current scope: **User + Authentication foundation only.**

---

## 1. Stack

| Concern | Choice |
|---|---|
| Runtime / Language | Node.js + TypeScript (strict, ESM) |
| HTTP | Express 5 |
| Database | MongoDB via Mongoose 9 |
| Validation | Zod v4 |
| Password hashing | argon2id |
| Tokens | `jsonwebtoken` (HS256) |
| Rate limiting | express-rate-limit |
| Testing | Vitest + supertest against real local MongoDB |

---

## 2. Directory Structure

```
src/
├── app/                          # Application shell + composition root
│   ├── app.ts                    # Express factory: middleware pipeline → routes → error handler
│   ├── server.ts                 # Bootstrap: connect DB → listen → graceful shutdown
│   ├── routes.ts                 # Mounts /api/v1/health and module routers (/auth, ...)
│   └── container.ts              # ★ Composition root — the ONLY place that wires concrete impls
│
├── config/
│   ├── env.ts                    # Zod-validated environment (fails fast on boot)
│   └── database.ts               # Mongoose connect/disconnect
│
├── modules/
│   ├── users/
│   │   ├── domain/               # Pure business core — zero framework imports
│   │   │   ├── entities/user.entity.ts            # User aggregate root (rich class)
│   │   │   ├── value-objects/user-preferences.vo.ts
│   │   │   └── repositories/user.repository.ts    # Persistence contract (interface)
│   │   ├── application/
│   │   │   ├── dto/user-profile.dto.ts            # Entity → API-safe DTO mapper
│   │   │   ├── dto/user-preferences.schema.ts     # Zod schema derived from the VO enums
│   │   │   └── use-cases/get-user-profile.use-case.ts
│   │   ├── infrastructure/
│   │   │   ├── models/user.model.ts               # Mongoose schema/model (never leaks out)
│   │   │   └── repositories/
│   │   │       ├── mongo-user.repository.ts       # Implements UserRepository
│   │   │       └── user.mapper.ts                 # Document ↔ entity mapping
│   │   └── presentation/          # (validators exported; controllers/routes added with CRUD later)
│   │
│   └── auth/
│       ├── domain/
│       │   ├── services/token-service.port.ts     # AccessTokenService / RefreshTokenService ports
│       │   └── repositories/
│       │       ├── refresh-token.repository.ts    # Session store contract
│       │       └── password-reset-token.repository.ts
│       ├── application/
│       │   ├── dto/auth.dto.ts                    # Commands + result DTOs
│       │   ├── services/auth-token-issuer.service.ts  # Mints pairs, persists hashed sessions
│       │   └── use-cases/                         # register, login, refresh, logout,
│       │                                          # forgot-password, reset-password
│       ├── infrastructure/
│       │   ├── models/                            # RefreshToken, PasswordResetToken (TTL indexes)
│       │   └── repositories/                      # Mongo implementations of both contracts
│       └── presentation/
│           ├── validators/auth.validators.ts      # Zod request schemas
│           ├── controllers/auth.controller.ts     # Thin HTTP adapter
│           └── routes/auth.routes.ts              # Route wiring + middleware chain
│
├── shared/                        # Cross-cutting kernel (no business logic)
│   ├── errors/                    # AppError base + ValidationError/Unauthorized/Forbidden/NotFound/Conflict
│   ├── middleware/                # validate, authenticate, error-handler, not-found, rate-limit
│   ├── security/password-hasher.port.ts           # Hashing contract (impl in infrastructure)
│   ├── types/                     # express.d.ts augmentation, AuthenticatedUser
│   ├── utils/                     # asyncHandler, api-response, crypto, duration
│   └── validation/primitives.ts   # emailSchema, strongPasswordSchema, personNameSchema
│
└── infrastructure/
    ├── database/                  # (reserved — connection lives in config/, re-exports here if needed)
    ├── logging/logger.ts          # Leveled logger (debug/info/warn/error)
    └── security/
        ├── argon-password-hasher.ts       # implements PasswordHasher port
        ├── jwt-access-token.service.ts    # implements AccessTokenService port
        └── jwt-refresh-token.service.ts   # implements RefreshTokenService port

tests/
├── setup/                         # vitest.setup.ts (env pinning), integration.db.ts (connect/clear)
├── unit/                          # entity, hasher, validators, token issuer (in-memory fakes)
└── integration/                   # black-box API tests per endpoint group
```

---

## 3. The Dependency Rule

```
                    ┌─────────────────────────────────────────┐
                    │              presentation               │  controllers, routes,
                    │        (HTTP concerns only)             │  zod validators
                    └────────────────────▲────────────────────┘
                                         │ calls
                    ┌────────────────────┴────────────────────┐
                    │              application                │  use cases, orchestration,
                    │   (business flow, no I/O knowledge)     │  DTOs, services
                    └───────▲───────────────────────▲─────────┘
                            │ depends on            │ depends on
              ┌─────────────┴────────┐   ┌──────────┴──────────────┐
              │       domain         │   │   shared contracts      │
              │ entities, VOs, ports │   │ AppError, hasher port,  │
              │ repository contracts │   │ utils                   │
              └──────────────────────┘   └─────────────────────────┘
                            ▲ implementations injected from outside
              ┌─────────────┴───────────────────────────────────┐
              │              infrastructure                     │
              │ mongoose models · argon2 · jsonwebtoken · mongo │
              └─────────────────────────────────────────────────┘
```

Hard rules enforced by layout:

1. **Domain never imports** Express, Mongoose, JWT or argon2 — only contracts it owns (`user.repository`, `token-service.port`) plus the shared kernel (`AppError`).
2. **Controllers are thin**: parse → use case → envelope. Zero branching on business state.
3. **Use cases** own orchestration: uniqueness checks, hashing, token issuance, session revocation.
4. **Repositories are interfaces**; Mongo details stay behind `infrastructure/**` implementations.
5. **Mongoose models never leave** their module's infrastructure folder.
6. **Dependency injection** is manual constructor injection, assembled once in `app/container.ts`. No DI framework — nothing else needs one yet (rule: no over-engineering).
7. **Cross-module access goes through public contracts only**: e.g. the auth module uses the *interface* `UserRepository` and the public `GetUserProfileUseCase` from users — never its models or internals.
8. **Business logic runs without MongoDB**: use cases accept any object satisfying a contract, so unit tests inject fakes (see `tests/unit/auth-token-issuer.test.ts`).

---

## 4. Request Lifecycle (example: `POST /api/v1/auth/login`)

```
Express
 → helmet/cors/json/urlencoded/morgan            (app.ts pipeline)
 → express-rate-limit                            (per-route limiter)
 → validate({ body: loginSchema })               Zod parse+normalize; failure → ValidationError(422, details[])
 → asyncHandler(controller.login)                controller delegates, errors bubble
     → LoginUseCase.execute(command)             application layer
         → userRepository.findByEmail()          through the interface
         → passwordHasher.verify()               argon2 behind the port
         → authTokenIssuer.issue()               access JWT + refresh JWT + hashed session row
 → sendSuccess(res, { user, tokens })            { success: true, data }
 ↘ any thrown error → errorHandlerMiddleware     AppError → its status/code; unknown → 500 generic
```

---

## 5. Authentication Design

### Token model

| Token | Format | Secret | Lifetime | Storage |
|---|---|---|---|---|
| Access | JWT HS256 (`sub`, `email`, aud/iss) | `JWT_ACCESS_SECRET` | 15m (env) | nowhere — stateless |
| Refresh | JWT HS256 (`sub`, `jti`) | `JWT_REFRESH_SECRET` (separate!) | 7d (env) | **SHA-256 hash only**, in `refreshtokens` collection w/ TTL index |
| Reset | opaque random 384-bit | n/a | 15m (env) | **SHA-256 hash only**, single-use |

Deliberate choices:

- **Separate secrets** so a leaked access secret can't mint refresh tokens.
- **Only hashes persisted** — a full database leak yields zero usable tokens.
- **Rotation on every refresh**: old session revoked, new pair issued.
- **Reuse detection**: presenting an already-revoked refresh token implies theft → *all* sessions of that user are revoked immediately (`REFRESH_TOKEN_REUSE_DETECTED`).
- **Body delivery** (not cookies): React Native today + web later; RN clients store the refresh token in Keychain/Keystore (e.g. expo-secure-store).
- Reset tokens invalidate all previous ones, are single-use, and reset-password revokes every refresh session.

### Endpoints

| Method | Path | Success | Notes |
|---|---|---|---|
| POST | `/api/v1/auth/register` | `201` `{ user, tokens }` | 409 `EMAIL_ALREADY_EXISTS` (explicit, case-insensitive) |
| POST | `/api/v1/auth/login` | `200` `{ user, tokens }` | always generic `401 INVALID_CREDENTIALS`; timing-equalized dummy hash for unknown emails/inactive accounts |
| GET | `/api/v1/auth/me` | `200` `{ user }` | requires Bearer token; loads user fresh; inactive → `403 ACCOUNT_INACTIVE` |
| POST | `/api/v1/auth/refresh` | `200` `{ tokens }` | rotates; reuse → revoke-all |
| POST | `/api/v1/auth/logout` | `200` | idempotent, revokes presented session |
| POST | `/api/v1/auth/forgot-password` | `200` | byte-identical response whether or not the email exists |
| POST | `/api/v1/auth/reset-password` | `200` | single-use hashed token; revokes all sessions |
| GET | `/api/v1/health` | `200` | liveness |

### Authenticate middleware

`shared/middleware/authenticate.middleware.ts`:
1. reads `Authorization: Bearer <token>` → `401 AUTHENTICATION_REQUIRED`
2. verifies signature/aud/issuer/expiry → `401 INVALID_ACCESS_TOKEN` / `ACCESS_TOKEN_EXPIRED`
3. loads the user (existence + active check) → `401 USER_NOT_FOUND` / `403 ACCOUNT_INACTIVE`
4. attaches typed identity: `req.user = { id, email }`

---

## 6. Error System & Response Envelope

```jsonc
// success
{ "success": true,  "data": { /* ... */ } }

// error
{ "success": false, "error": {
    "code": "EMAIL_ALREADY_EXISTS",          // stable machine-readable code
    "message": "An account with this email already exists",
    "details": [{ "field": "email", "message": "..." }]   // validation only
} }
```

| Status | Codes (examples) | Source |
|---|---|---|
| 400 | `MALFORMED_JSON` | error-handler middleware |
| 401 | `INVALID_CREDENTIALS`, `AUTHENTICATION_REQUIRED`, `INVALID_ACCESS_TOKEN`, `ACCESS_TOKEN_EXPIRED`, `INVALID_REFRESH_TOKEN`, `EXPIRED_REFRESH_TOKEN`, `REFRESH_TOKEN_REUSE_DETECTED`, `INVALID_PASSWORD_RESET_TOKEN` | auth layer |
| 403 | `ACCOUNT_INACTIVE`, `FORBIDDEN` | middleware/use cases |
| 404 | `USER_NOT_FOUND`, `ROUTE_NOT_FOUND` | use cases / fallback |
| 409 | `EMAIL_ALREADY_EXISTS` | uniqueness (+ unique-index race guard) |
| 422 | `VALIDATION_ERROR` + `details[]` | Zod validation middleware |
| 429 | `RATE_LIMIT_EXCEEDED` | rate limiter on auth mutations |
| 500 | `INTERNAL_SERVER_ERROR` | unknown errors (logged, never leak internals) |

Passwords/hashes can never appear in responses: the model marks `passwordHash` `select: false`, repositories hydrate it explicitly, and serialization goes through `User.toPublic()` → `toUserProfileDto()`, which structurally excludes it.

---

## 7. Security Checklist

- ✅ argon2id hashing (OWASP-tuned params, env-configurable), per-hash salts
- ✅ Zod validation + normalization on every request body (trim/lowercase emails)
- ✅ Strong password policy: ≥8 chars, lower/upper/digit/special, ≤128
- ✅ Email normalization everywhere (entity-level guard even below transport layer)
- ✅ Duplicate-account protection: pre-check **and** unique index race guard (11000 → 409)
- ✅ Anti-enumeration: identical login/forgot/reset responses + timing equalization
- ✅ Rate limiting on all auth mutations (env-tunable window/max)
- ✅ Short-lived access tokens, separate refresh secret, issuer/audience pinned
- ✅ Refresh/reset tokens stored hashed, TTL-indexed, rotated/single-use
- ✅ Reuse detection → cascade session revocation
- ✅ Helmet, disabled `x-powered-by`, 16 kB JSON body cap
- ✅ Centralized error handling; no stacks/internals in responses
- ✅ No hardcoded secrets; `.env` gitignored; secrets validated ≥32 chars at boot
- ✅ Reset-token raw values only ever surface via the dev/test log sink hook (email service will replace it)

---

## 8. Testing Strategy

| Suite | Location | Needs DB? | Covers |
|---|---|---|---|
| Unit — entity | `tests/unit/user.entity.test.ts` | no | normalization, invariants, prefs, safe serialization |
| Unit — hasher | `tests/unit/password-hasher.test.ts` | no | argon2id round-trip, salting, malformed hashes |
| Unit — validators | `tests/unit/auth-validators.test.ts` | no | password policy, email casing, schemas |
| Unit — token issuer | `tests/unit/auth-token-issuer.test.ts` | no | hashed-only persistence (in-memory fakes — proof of rule 9) |
| Integration | `tests/integration/*.test.ts` | local Mongo (`autivo_test`, auto-cleaned) | registration ✓ duplicate ✓ invalid payloads ✓ hashing ✓ login ✓ bad credentials ✓ inactive user ✓ protected /me ✓ invalid JWT ✓ expired JWT ✓ refresh rotation/reuse/logout ✓ forgot/reset ✓ |

Run: `npm test` (CI-friendly, hermetic DB name forced by `tests/setup/vitest.setup.ts`).

---

## 9. Environment Variables

| Variable | Default | Purpose |
|---|---|---|
| `NODE_ENV` | development | development \| test \| production |
| `PORT` | 5000 | HTTP port |
| `MONGODB_URI` | — | primary database (required) |
| `MONGODB_TEST_URI` | mongodb://127.0.0.1:27017/autivo_test | tests force this URI |
| `JWT_ACCESS_SECRET` | — | ≥32 chars (validated) |
| `JWT_REFRESH_SECRET` | — | ≥32 chars (validated) |
| `ACCESS_TOKEN_EXPIRATION` | 15m | format `\d+[smhd]` |
| `REFRESH_TOKEN_EXPIRATION` | 7d | format `\d+[smhd]` |
| `PASSWORD_RESET_TOKEN_EXPIRATION` | 15m | format `\d+[smhd]` |
| `ARGON2_MEMORY_COST` / `_TIME_COST` / `_PARALLELISM` | 19456 / 2 / 1 | hashing params |
| `RATE_LIMIT_WINDOW_MS` / `RATE_LIMIT_MAX` | 600000 / 100 | auth rate limiting |
| `CORS_ORIGIN` | (empty) | comma-separated origins, `*`, or empty to deny all cross-origin |

Invalid config aborts startup with a precise issue list (Zod).

---

## 10. Adding the Next Module (recipe)

Vehicles/Maintenance/Shops/etc. follow the identical skeleton:

```
src/modules/<feature>/
├── domain/         entities + value objects + repository interfaces
├── application/    dtos + use cases (+ module services)
├── infrastructure/ mongoose models + repository implementations
└── presentation/   validators + thin controllers + routes factory
```

Then: build it in `container.ts`, mount its router in `app/routes.ts`, and add tests mirroring the existing suites. Existing modules remain untouched — that isolation is the point of the architecture.

---

## 11. Commands

```bash
npm run dev         # tsx watch (development)
npm run build       # tsc → dist/
npm start           # node dist/app/server.js
npm run typecheck   # strict tsc over src + tests
npm test            # vitest run (unit + integration)
npm run test:watch  # vitest watch mode
```
