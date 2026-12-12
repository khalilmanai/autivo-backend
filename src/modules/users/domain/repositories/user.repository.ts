import type { User } from '../entities/user.entity.js';

/**
 * Persistence contract for the Users module.
 * Implemented by infrastructure (MongoDB/Mongoose); consumers depend on
 * this interface only.
 */
export interface UserRepository {
  findById(id: string): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  findByGoogleId(googleId: string): Promise<User | null>;
  create(user: User): Promise<User>;
  save(user: User): Promise<User>;
}
