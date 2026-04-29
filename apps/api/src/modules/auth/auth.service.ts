import { ConflictException, Inject, Injectable } from '@nestjs/common';
import * as argon2 from 'argon2';
import type { RegisterInput, UpsertOAuthInput, UserDto, VerifyCredentialsInput } from '@app/shared';

export interface AuthRepository {
  findByEmail(email: string): Promise<any | null>;
  findByGoogleSub(sub: string): Promise<any | null>;
  createCredentials(input: { email: string; name: string; passwordHash: string }): Promise<any>;
  upsertOAuth(input: {
    sub: string;
    email: string;
    name: string;
    image: string | null;
  }): Promise<any>;
}

export const AUTH_REPO = Symbol('AUTH_REPO');

@Injectable()
export class AuthService {
  constructor(@Inject(AUTH_REPO) private readonly repo: AuthRepository) {}

  async register(input: RegisterInput): Promise<UserDto> {
    const existing = await this.repo.findByEmail(input.email);
    if (existing)
      throw new ConflictException({
        error: { code: 'EMAIL_TAKEN', message: 'Email already registered' },
      });
    const passwordHash = await argon2.hash(input.password, { type: argon2.argon2id });
    const u = await this.repo.createCredentials({
      email: input.email,
      name: input.name,
      passwordHash,
    });
    return this.toDto(u);
  }

  async verifyCredentials(input: VerifyCredentialsInput): Promise<UserDto | null> {
    const u = await this.repo.findByEmail(input.email);
    if (!u || !u.passwordHash) return null;
    const ok = await argon2.verify(u.passwordHash, input.password);
    return ok ? this.toDto(u) : null;
  }

  async upsertOAuth(input: UpsertOAuthInput): Promise<UserDto> {
    const u = await this.repo.upsertOAuth({
      sub: input.sub,
      email: input.email,
      name: input.name,
      image: input.image ?? null,
    });
    return this.toDto(u);
  }

  private toDto(u: any): UserDto {
    return {
      id: u.id,
      email: u.email,
      name: u.name,
      image: u.image ?? null,
      createdAt: u.createdAt instanceof Date ? u.createdAt.toISOString() : u.createdAt,
    };
  }
}
