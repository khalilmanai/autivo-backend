/**
 * Runs before every test file. All environment variables the app requires
 * are pinned here BEFORE any src module is imported, so config/env.ts
 * validates against test values — never against a developer's .env.
 *
 * The MongoDB URI is forced to the dedicated test database so integration
 * tests can never touch development data.
 */
process.env.NODE_ENV = 'test';

process.env.JWT_ACCESS_SECRET ||= 'test-access-secret-value-with-at-least-32-characters!!';
process.env.JWT_REFRESH_SECRET ||= 'test-refresh-secret-value-with-at-least-32-characters!';

process.env.ACCESS_TOKEN_EXPIRATION ||= '15m';
process.env.REFRESH_TOKEN_EXPIRATION ||= '7d';
process.env.PASSWORD_RESET_TOKEN_EXPIRATION ||= '15m';

// Cheap argon2 parameters keep unit tests fast.
process.env.ARGON2_MEMORY_COST ||= '4096';
process.env.ARGON2_TIME_COST ||= '1';
process.env.ARGON2_PARALLELISM ||= '1';

// Effectively disables rate limiting inside tests (middleware also self-skips).
process.env.RATE_LIMIT_WINDOW_MS ||= '60000';
process.env.RATE_LIMIT_MAX ||= '100000';

process.env.MONGODB_TEST_URI ||= 'mongodb://127.0.0.1:27017/autivo_test';
process.env.MONGODB_URI = process.env.MONGODB_TEST_URI;
