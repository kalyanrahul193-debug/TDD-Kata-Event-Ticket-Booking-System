import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { IUserRepository } from '../repositories/userRepository';
import { AuthTokenPayload, PublicUser, User, UserRole } from '../types/domain';
import {
  ConflictError,
  ForbiddenError,
  UnauthorizedError,
  ValidationError
} from '../utils/errors';

export interface RegisterInput {
  name?: unknown;
  email?: unknown;
  password?: unknown;
  role?: unknown;
  adminSecret?: unknown;
}

export interface LoginInput {
  email?: unknown;
  password?: unknown;
}

export interface AuthResult {
  token: string;
  user: PublicUser;
}

export interface AuthServiceOptions {
  jwtSecret: string;
  jwtExpiresIn: string;
  adminRegistrationSecret?: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BCRYPT_SALT_ROUNDS = 10;

export class AuthService {
  constructor(
    private readonly userRepository: IUserRepository,
    private readonly options: AuthServiceOptions
  ) {}

  async register(input: RegisterInput): Promise<AuthResult> {
    const name = typeof input.name === 'string' ? input.name.trim() : '';
    const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
    const password = typeof input.password === 'string' ? input.password : '';

    if (name.length < 2) {
      throw new ValidationError('Name must be at least 2 characters long');
    }
    if (!EMAIL_PATTERN.test(email)) {
      throw new ValidationError('A valid email address is required');
    }
    if (password.length < 6) {
      throw new ValidationError('Password must be at least 6 characters long');
    }

    const role = this.resolveRequestedRole(input.role, input.adminSecret);

    const existing = this.userRepository.findByEmail(email);
    if (existing) {
      throw new ConflictError('An account with this email already exists');
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);
    const user = this.userRepository.create({
      id: randomUUID(),
      name,
      email,
      passwordHash,
      role,
      createdAt: new Date().toISOString()
    });

    return this.buildAuthResult(user);
  }

  async login(input: LoginInput): Promise<AuthResult> {
    const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
    const password = typeof input.password === 'string' ? input.password : '';

    if (!email || !password) {
      throw new ValidationError('Email and password are required');
    }

    const user = this.userRepository.findByEmail(email);
    if (!user) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const matches = await bcrypt.compare(password, user.passwordHash);
    if (!matches) {
      throw new UnauthorizedError('Invalid email or password');
    }

    return this.buildAuthResult(user);
  }

  verifyToken(token: string): AuthTokenPayload {
    try {
      const decoded = jwt.verify(token, this.options.jwtSecret) as AuthTokenPayload;
      if (!decoded || typeof decoded.sub !== 'string' || !decoded.role) {
        throw new UnauthorizedError('Invalid authentication token');
      }
      return decoded;
    } catch {
      throw new UnauthorizedError('Invalid or expired authentication token');
    }
  }

  private resolveRequestedRole(requestedRole: unknown, adminSecret: unknown): UserRole {
    if (requestedRole === undefined || requestedRole === null || requestedRole === 'user') {
      return 'user';
    }
    if (requestedRole !== 'admin') {
      throw new ValidationError('Invalid user role');
    }

    if (
      this.options.adminRegistrationSecret &&
      adminSecret === this.options.adminRegistrationSecret
    ) {
      return 'admin';
    }

    throw new ForbiddenError('Unauthorized attempt to register an admin account');
  }

  private buildAuthResult(user: User): AuthResult {
    const payload: AuthTokenPayload = {
      sub: user.id,
      email: user.email,
      role: user.role
    };
    const token = jwt.sign(payload, this.options.jwtSecret, {
      expiresIn: this.options.jwtExpiresIn as jwt.SignOptions['expiresIn']
    });

    return {
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role
      }
    };
  }
}
