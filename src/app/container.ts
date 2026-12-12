import { env } from '../config/env.js';
import { logger } from '../infrastructure/logging/logger.js';
import { ArgonPasswordHasher } from '../infrastructure/security/argon-password-hasher.js';
import { GoogleTokenVerifierImpl } from '../infrastructure/security/google-token-verifier.js';
import { JwtAccessTokenService } from '../infrastructure/security/jwt-access-token.service.js';
import { JwtRefreshTokenService } from '../infrastructure/security/jwt-refresh-token.service.js';
import { GetUserProfileUseCase } from '../modules/users/application/use-cases/get-user-profile.use-case.js';
import { UpdateUserProfileUseCase } from '../modules/users/application/use-cases/update-user-profile.use-case.js';
import { UpdateUserPreferencesUseCase } from '../modules/users/application/use-cases/update-user-preferences.use-case.js';
import { ChangeEmailUseCase } from '../modules/users/application/use-cases/change-email.use-case.js';
import { ChangePasswordUseCase } from '../modules/users/application/use-cases/change-password.use-case.js';
import { MongoUserRepository } from '../modules/users/infrastructure/repositories/mongo-user.repository.js';
import { UserController } from '../modules/users/presentation/controllers/user.controller.js';
import { MongoCarRepository } from '../modules/cars/infrastructure/repositories/mongo-car.repository.js';
import { MongoCarPartRepository } from '../modules/cars/infrastructure/repositories/mongo-car-part.repository.js';
import { MongoMaintenanceRepository } from '../modules/cars/infrastructure/repositories/mongo-maintenance.repository.js';
import { MongoVehicleConfigRepository } from '../modules/cars/infrastructure/repositories/mongo-vehicle-config.repository.js';
import { NhtsaVehicleCatalogService } from '../modules/cars/infrastructure/services/nhtsa-vehicle-catalog.service.js';
import { NhtsaVinDecoder } from '../modules/cars/infrastructure/services/nhtsa-vin-decoder.js';
import { AutoDevVinDecoder } from '../modules/cars/infrastructure/services/auto-dev-vin-decoder.js';
import { VehdbCatalogService } from '../modules/cars/infrastructure/services/vehdb-catalog.service.js';
import { VinService } from '../modules/cars/infrastructure/services/vin-service.js';
import { CreateCarUseCase } from '../modules/cars/application/use-cases/create-car.use-case.js';
import { GetCarUseCase } from '../modules/cars/application/use-cases/get-car.use-case.js';
import { ListCarsUseCase } from '../modules/cars/application/use-cases/list-cars.use-case.js';
import { UpdateCarUseCase } from '../modules/cars/application/use-cases/update-car.use-case.js';
import { DeleteCarUseCase } from '../modules/cars/application/use-cases/delete-car.use-case.js';
import { DecodeVinUseCase } from '../modules/cars/application/use-cases/decode-vin.use-case.js';
import { GetCarPartsUseCase } from '../modules/cars/application/use-cases/get-car-parts.use-case.js';
import { GetCarPartStatusUseCase } from '../modules/cars/application/use-cases/get-car-part-status.use-case.js';
import { UpsertCarPartStatusUseCase } from '../modules/cars/application/use-cases/upsert-car-part-status.use-case.js';
import { DeleteCarPartStatusUseCase } from '../modules/cars/application/use-cases/delete-car-part-status.use-case.js';
import { CreateMaintenanceUseCase } from '../modules/cars/application/use-cases/create-maintenance.use-case.js';
import { GetMaintenanceUseCase } from '../modules/cars/application/use-cases/get-maintenance.use-case.js';
import { ListMaintenanceUseCase } from '../modules/cars/application/use-cases/list-maintenance.use-case.js';
import { UpdateMaintenanceUseCase } from '../modules/cars/application/use-cases/update-maintenance.use-case.js';
import { DeleteMaintenanceUseCase } from '../modules/cars/application/use-cases/delete-maintenance.use-case.js';
import { CarController } from '../modules/cars/presentation/controllers/car.controller.js';
import { CarPartController } from '../modules/cars/presentation/controllers/car-part.controller.js';
import { MaintenanceController } from '../modules/cars/presentation/controllers/maintenance.controller.js';
import { VinDecodeController } from '../modules/cars/presentation/controllers/vin-decode.controller.js';
import { VehicleCatalogController } from '../modules/cars/presentation/controllers/vehicle-catalog.controller.js';
import { AuthTokenIssuer } from '../modules/auth/application/services/auth-token-issuer.service.js';
import { ForgotPasswordUseCase } from '../modules/auth/application/use-cases/forgot-password.use-case.js';
import { GoogleSignInUseCase } from '../modules/auth/application/use-cases/google-sign-in.use-case.js';
import { LoginUseCase } from '../modules/auth/application/use-cases/login.use-case.js';
import { LogoutUseCase } from '../modules/auth/application/use-cases/logout.use-case.js';
import { RefreshTokensUseCase } from '../modules/auth/application/use-cases/refresh.use-case.js';
import { RegisterUseCase } from '../modules/auth/application/use-cases/register.use-case.js';
import { ResetPasswordUseCase } from '../modules/auth/application/use-cases/reset-password.use-case.js';
import { MongoPasswordResetTokenRepository } from '../modules/auth/infrastructure/repositories/mongo-password-reset-token.repository.js';
import { MongoRefreshTokenRepository } from '../modules/auth/infrastructure/repositories/mongo-refresh-token.repository.js';
import { AuthController } from '../modules/auth/presentation/controllers/auth.controller.js';
import { makeAuthenticateMiddleware } from '../shared/middleware/authenticate.middleware.js';
import { createRateLimiter } from '../shared/middleware/rate-limit.middleware.js';
import { parseDurationSeconds } from '../shared/utils/duration.util.js';

/**
 * Composition root — the ONLY place where concrete implementations are
 * instantiated and injected. Everything downstream depends on contracts.
 */
export function buildContainer() {
  const accessTokenTtlSeconds = parseDurationSeconds(env.accessTokenExpiration);
  const refreshTokenTtlSeconds = parseDurationSeconds(env.refreshTokenExpiration);
  const resetTokenTtlSeconds = parseDurationSeconds(env.passwordResetTokenExpiration);

  // ---- security services (implement domain ports) ----
  const passwordHasher = new ArgonPasswordHasher();
  const accessTokenService = new JwtAccessTokenService(env.jwtAccessSecret, accessTokenTtlSeconds);
  const refreshTokenService = new JwtRefreshTokenService(env.jwtRefreshSecret, refreshTokenTtlSeconds);

  // Google token verifier (only if GOOGLE_CLIENT_ID is configured)
  const googleTokenVerifier = env.googleClientId
    ? new GoogleTokenVerifierImpl(env.googleClientId)
    : null;

  // ---- persistence ----
  const userRepository = new MongoUserRepository();
  const refreshTokenRepository = new MongoRefreshTokenRepository();
  const passwordResetTokenRepository = new MongoPasswordResetTokenRepository();
  const carRepository = new MongoCarRepository();
  const carPartRepository = new MongoCarPartRepository();
  const maintenanceRepository = new MongoMaintenanceRepository();
  const nhtsaVehicleCatalog = new NhtsaVehicleCatalogService();
  const vehicleConfigRepository = new MongoVehicleConfigRepository(nhtsaVehicleCatalog);

  // ---- users module use cases ----
  const getUserProfileUseCase = new GetUserProfileUseCase(userRepository);
  const updateUserProfileUseCase = new UpdateUserProfileUseCase(userRepository);
  const updateUserPreferencesUseCase = new UpdateUserPreferencesUseCase(userRepository);
  const changeEmailUseCase = new ChangeEmailUseCase(userRepository, passwordHasher);
  const changePasswordUseCase = new ChangePasswordUseCase(
    userRepository,
    passwordHasher,
    refreshTokenRepository,
  );

  // ---- cars module use cases ----
  const createCarUseCase = new CreateCarUseCase(carRepository, userRepository);
  const getCarUseCase = new GetCarUseCase(carRepository);
  const listCarsUseCase = new ListCarsUseCase(carRepository);
  const updateCarUseCase = new UpdateCarUseCase(carRepository);
  const deleteCarUseCase = new DeleteCarUseCase(carRepository);

  // ---- VIN decode ----
  const nhtsaDecoder = new NhtsaVinDecoder();
  const autoDevDecoder = env.autoDevApiKey
    ? new AutoDevVinDecoder(env.autoDevApiKey, env.autoDevBaseUrl)
    : null;
  const vinService = autoDevDecoder
    ? new VinService(autoDevDecoder, nhtsaDecoder)
    : new VinService(nhtsaDecoder);
  const decodeVinUseCase = new DecodeVinUseCase(vinService);

  // ---- vehicle catalog (VehDB) ----
  const vehdbService = env.vehdbApiKey
    ? new VehdbCatalogService(env.vehdbApiKey, env.vehdbBaseUrl)
    : null;

  // ---- car-parts sub-module use cases ----
  const getCarPartsUseCase = new GetCarPartsUseCase(carPartRepository, carRepository);
  const getCarPartStatusUseCase = new GetCarPartStatusUseCase(carPartRepository, carRepository);
  const upsertCarPartStatusUseCase = new UpsertCarPartStatusUseCase(carPartRepository, carRepository);
  const deleteCarPartStatusUseCase = new DeleteCarPartStatusUseCase(carPartRepository, carRepository);

  // ---- maintenance sub-module use cases ----
  const createMaintenanceUseCase = new CreateMaintenanceUseCase(maintenanceRepository, carRepository);
  const getMaintenanceUseCase = new GetMaintenanceUseCase(maintenanceRepository, carRepository);
  const listMaintenanceUseCase = new ListMaintenanceUseCase(maintenanceRepository, carRepository);
  const updateMaintenanceUseCase = new UpdateMaintenanceUseCase(maintenanceRepository, carRepository);
  const deleteMaintenanceUseCase = new DeleteMaintenanceUseCase(maintenanceRepository, carRepository);

  // ---- auth module ----
  const authTokenIssuer = new AuthTokenIssuer({
    accessTokenService,
    refreshTokenService,
    refreshTokenRepository,
    accessTokenTtlSeconds,
  });

  const registerUseCase = new RegisterUseCase(userRepository, passwordHasher, authTokenIssuer);
  const loginUseCase = new LoginUseCase(userRepository, passwordHasher, authTokenIssuer);
  const refreshTokensUseCase = new RefreshTokensUseCase(
    refreshTokenService,
    refreshTokenRepository,
    userRepository,
    authTokenIssuer,
  );
  const logoutUseCase = new LogoutUseCase(refreshTokenRepository);

  const forgotPasswordUseCase = new ForgotPasswordUseCase({
    userRepository,
    passwordResetTokenRepository,
    resetTokenTtlSeconds,
    onResetTokenIssued: ({ email, token, expiresAt }) => {
      if (!env.isProduction) {
        logger.debug(`[dev-only] Password reset token issued for ${email}`, {
          token,
          expiresAt: expiresAt.toISOString(),
        });
      }
    },
  });

  const resetPasswordUseCase = new ResetPasswordUseCase(
    userRepository,
    passwordHasher,
    passwordResetTokenRepository,
    refreshTokenRepository,
  );

  const googleSignInUseCase = googleTokenVerifier
    ? new GoogleSignInUseCase(userRepository, googleTokenVerifier, authTokenIssuer)
    : null;

  // ---- presentation ----
  if (!googleSignInUseCase) {
    logger.warn('GOOGLE_CLIENT_ID not configured — Google sign-in is disabled');
  }

  const authController = new AuthController({
    registerUseCase,
    loginUseCase,
    getUserProfileUseCase,
    refreshTokensUseCase,
    logoutUseCase,
    forgotPasswordUseCase,
    resetPasswordUseCase,
    googleSignInUseCase,
  });

  const userController = new UserController({
    getUserProfileUseCase,
    updateUserProfileUseCase,
    updateUserPreferencesUseCase,
    changeEmailUseCase,
    changePasswordUseCase,
  });

  const carController = new CarController({
    createCarUseCase,
    getCarUseCase,
    listCarsUseCase,
    updateCarUseCase,
    deleteCarUseCase,
  });

  const carPartController = new CarPartController({
    getCarPartsUseCase,
    getCarPartStatusUseCase,
    upsertCarPartStatusUseCase,
    deleteCarPartStatusUseCase,
  });

  const maintenanceController = new MaintenanceController({
    createMaintenanceUseCase,
    getMaintenanceUseCase,
    listMaintenanceUseCase,
    updateMaintenanceUseCase,
    deleteMaintenanceUseCase,
  });

  const vinDecodeController = new VinDecodeController({ decodeVinUseCase });

  const vehicleCatalogController = new VehicleCatalogController({
    vehicleConfigRepository,
    vehdbService,
  });

  const authenticate = makeAuthenticateMiddleware({ accessTokenService, userRepository });

  // Separate budgets: brute-force protection on auth, and a generous bucket
  // for ordinary authenticated writes so normal app usage is never throttled.
  const authRateLimiter = createRateLimiter(env.authRateLimitWindowMs, env.authRateLimitMax);
  const writeRateLimiter = createRateLimiter(env.rateLimitWindowMs, env.rateLimitMax);

  return {
    authController,
    userController,
    carController,
    carPartController,
    maintenanceController,
    vinDecodeController,
    vehicleCatalogController,
    authenticate,
    authRateLimiter,
    writeRateLimiter,
  };
}

export type Container = ReturnType<typeof buildContainer>;
