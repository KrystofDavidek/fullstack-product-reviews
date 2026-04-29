import { z } from 'zod';

export const RegisterInput = z.object({
  email: z.string().email().max(254),
  password: z.string().min(8).max(200),
  name: z.string().min(1).max(120),
});

export type RegisterInput = z.infer<typeof RegisterInput>;

export const VerifyCredentialsInput = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export type VerifyCredentialsInput = z.infer<typeof VerifyCredentialsInput>;

export const UpsertOAuthInput = z.object({
  provider: z.literal('google'),
  sub: z.string().min(1),
  email: z.string().email(),
  name: z.string().min(1),
  image: z.string().url().nullable().optional(),
});

export type UpsertOAuthInput = z.infer<typeof UpsertOAuthInput>;

export const UserDto = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
  name: z.string(),
  image: z.string().url().nullable(),
  createdAt: z.string().datetime(),
});

export type UserDto = z.infer<typeof UserDto>;
