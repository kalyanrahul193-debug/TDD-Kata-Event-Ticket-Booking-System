import { describe, expect, it, vi } from 'vitest';
import { CreateUserParams, IUserRepository } from '../../src/repositories/userRepository';
import { AuthService } from '../../src/services/authService';
import { User } from '../../src/types/domain';
import { ForbiddenError, UnauthorizedError, ValidationError } from '../../src/utils/errors';

function makeInMemoryRepo(): IUserRepository {
  const users: User[] = [];
  return {
    findByEmail: (email: string) =>
      users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase()) ?? null,
    findById: (id: string) => users.find((u) => u.id === id) ?? null,
    create: (params: CreateUserParams) => {
      const user: User = { ...params };
      users.push(user);
      return user;
    }
  };
}

describe('AuthService (Unit)', () => {
  it('allows admin registration when valid adminRegistrationSecret is supplied', async () => {
    const repo = makeInMemoryRepo();
    const service = new AuthService(repo, {
      jwtSecret: 'test-secret',
      jwtExpiresIn: '1h',
      adminRegistrationSecret: 'top-secret-key'
    });

    const result = await service.register({
      name: '  Root Admin  ',
      email: ' ADMIN@StagePass.dev ',
      password: 'AdminPassword1',
      role: 'admin',
      adminSecret: 'top-secret-key'
    });

    expect(result.user).toEqual({
      id: expect.any(String),
      name: 'Root Admin',
      email: 'admin@stagepass.dev',
      role: 'admin'
    });
    expect(service.verifyToken(result.token).role).toBe('admin');
  });

  it('rejects unrecognized role values', async () => {
    const service = new AuthService(makeInMemoryRepo(), {
      jwtSecret: 'test-secret',
      jwtExpiresIn: '1h'
    });

    await expect(
      service.register({
        name: 'Test',
        email: 'test@example.com',
        password: 'Password123',
        role: 'superadmin'
      })
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it('rejects admin registration with wrong adminSecret', async () => {
    const service = new AuthService(makeInMemoryRepo(), {
      jwtSecret: 'test-secret',
      jwtExpiresIn: '1h',
      adminRegistrationSecret: 'real-secret'
    });

    await expect(
      service.register({
        name: 'Test',
        email: 'test@example.com',
        password: 'Password123',
        role: 'admin',
        adminSecret: 'wrong-secret'
      })
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it('rejects tampered or expired JWT tokens', () => {
    const service = new AuthService(makeInMemoryRepo(), {
      jwtSecret: 'test-secret',
      jwtExpiresIn: '1h'
    });

    expect(() => service.verifyToken('invalid.token.value')).toThrow(UnauthorizedError);
  });

  it('requires both email and password on login', async () => {
    const repo = makeInMemoryRepo();
    const spy = vi.spyOn(repo, 'findByEmail');
    const service = new AuthService(repo, {
      jwtSecret: 'test-secret',
      jwtExpiresIn: '1h'
    });

    await expect(service.login({ email: '', password: '123' })).rejects.toBeInstanceOf(
      ValidationError
    );
    expect(spy).not.toHaveBeenCalled();
  });
});
