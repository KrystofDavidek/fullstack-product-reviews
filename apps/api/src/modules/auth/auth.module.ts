import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ConfigService } from '@nestjs/config';
import { eq } from 'drizzle-orm';
import { AuthService, AUTH_REPO, AuthRepository } from './auth.service';
import { AuthController } from './auth.controller';
import { JwtStrategy } from './jwt.strategy';
import { InternalAuthGuard } from './internal-auth.guard';
import { DB } from '../../db/db.module';
import type { Db } from '../../db/client';
import { users } from '../../db/schema';

const drizzleAuthRepo = (db: Db): AuthRepository => ({
  async findByEmail(email) {
    const [u] = await db.select().from(users).where(eq(users.email, email)).limit(1);
    return u ?? null;
  },
  async findByGoogleSub(sub) {
    const [u] = await db.select().from(users).where(eq(users.googleSub, sub)).limit(1);
    return u ?? null;
  },
  async createCredentials({ email, name, passwordHash }) {
    const [u] = await db.insert(users).values({ email, name, passwordHash }).returning();
    return u;
  },
  async upsertOAuth({ sub, email, name, image }) {
    const [bySub] = await db.select().from(users).where(eq(users.googleSub, sub)).limit(1);
    if (bySub) {
      const [updated] = await db
        .update(users)
        .set({ name, image, updatedAt: new Date() })
        .where(eq(users.id, bySub.id))
        .returning();
      return updated;
    }
    const [byEmail] = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (byEmail) {
      const [updated] = await db
        .update(users)
        .set({ googleSub: sub, name, image: image ?? byEmail.image, updatedAt: new Date() })
        .where(eq(users.id, byEmail.id))
        .returning();
      return updated;
    }
    const [created] = await db
      .insert(users)
      .values({ email, name, image, googleSub: sub })
      .returning();
    return created;
  },
});

@Module({
  imports: [
    PassportModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (c: ConfigService) => ({
        secret: c.getOrThrow<string>('JWT_SECRET'),
        signOptions: { expiresIn: '1h' },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    JwtStrategy,
    InternalAuthGuard,
    { provide: AUTH_REPO, inject: [DB], useFactory: (db: Db) => drizzleAuthRepo(db) },
  ],
  exports: [JwtStrategy, PassportModule],
})
export class AuthModule {}
