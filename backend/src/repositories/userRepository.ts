import { AppDatabase } from '../db/database';
import { User, UserRole } from '../types/domain';

export interface CreateUserParams {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  createdAt: string;
}

export interface IUserRepository {
  findByEmail(email: string): User | null;
  findById(id: string): User | null;
  create(params: CreateUserParams): User;
}

interface UserRow {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  role: UserRole;
  created_at: string;
}

function mapRowToUser(row: UserRow): User {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    passwordHash: row.password_hash,
    role: row.role,
    createdAt: row.created_at
  };
}

export class SqliteUserRepository implements IUserRepository {
  constructor(private readonly db: AppDatabase) {}

  findByEmail(email: string): User | null {
    const stmt = this.db.connection.prepare(
      'SELECT id, name, email, password_hash, role, created_at FROM users WHERE LOWER(email) = LOWER(?)'
    );
    const row = stmt.get(email.trim()) as UserRow | undefined;
    return row ? mapRowToUser(row) : null;
  }

  findById(id: string): User | null {
    const stmt = this.db.connection.prepare(
      'SELECT id, name, email, password_hash, role, created_at FROM users WHERE id = ?'
    );
    const row = stmt.get(id) as UserRow | undefined;
    return row ? mapRowToUser(row) : null;
  }

  create(params: CreateUserParams): User {
    const stmt = this.db.connection.prepare(
      `INSERT INTO users (id, name, email, password_hash, role, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    );
    stmt.run(
      params.id,
      params.name,
      params.email,
      params.passwordHash,
      params.role,
      params.createdAt
    );

    return {
      id: params.id,
      name: params.name,
      email: params.email,
      passwordHash: params.passwordHash,
      role: params.role,
      createdAt: params.createdAt
    };
  }
}
