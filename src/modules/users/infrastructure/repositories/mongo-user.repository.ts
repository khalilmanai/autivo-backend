import { ConflictError } from '../../../../shared/errors/index.js';
import type { User } from '../../domain/entities/user.entity.js';
import type { UserRepository } from '../../domain/repositories/user.repository.js';
import { UserModel } from '../models/user.model.js';
import { toDomainEntity, toNewDocument } from './user.mapper.js';

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: number }).code === 11000
  );
}

export class MongoUserRepository implements UserRepository {
  async findById(id: string): Promise<User | null> {
    const document = await UserModel.findById(id).select('+passwordHash').exec();
    return document ? toDomainEntity(document) : null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const document = await UserModel.findOne({ email: email.trim().toLowerCase() })
      .select('+passwordHash')
      .exec();
    return document ? toDomainEntity(document) : null;
  }

  async findByGoogleId(googleId: string): Promise<User | null> {
    const document = await UserModel.findOne({ googleId })
      .select('+passwordHash')
      .exec();
    return document ? toDomainEntity(document) : null;
  }

  async create(user: User): Promise<User> {
    try {
      const created = await UserModel.create(toNewDocument(user));
      return toDomainEntity(created);
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        throw new ConflictError('An account with this email already exists', 'EMAIL_ALREADY_EXISTS');
      }
      throw error;
    }
  }

  async save(user: User): Promise<User> {
    const data = user.toPersistence();
    try {
      await UserModel.updateOne(
        { _id: data.id },
        {
          $set: {
            firstName: data.firstName,
            lastName: data.lastName,
            email: data.email,
            passwordHash: data.passwordHash,
            avatar: data.avatar,
            isEmailVerified: data.isEmailVerified,
            isActive: data.isActive,
            authProvider: data.authProvider,
            googleId: data.googleId,
            preferences: data.preferences,
            updatedAt: data.updatedAt,
          },
        },
      ).exec();
      return user;
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        throw new ConflictError('An account with this email already exists', 'EMAIL_ALREADY_EXISTS');
      }
      throw error;
    }
  }
}
