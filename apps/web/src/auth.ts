import NextAuth, { type NextAuthConfig, type NextAuthResult } from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import Google from 'next-auth/providers/google';
import { SignJWT } from 'jose';
import { VerifyCredentialsInput, type UpsertOAuthInput, type UserDto } from '@app/shared';
import { internalPost } from './lib/internal-api';

const jwtSecret = new TextEncoder().encode(process.env.JWT_SECRET!);

async function signApiToken(user: { id: string; email: string }): Promise<string> {
  return new SignJWT({ email: user.email })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime('1h')
    .sign(jwtSecret);
}

const config: NextAuthConfig = {
  trustHost: true,
  providers: [
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID ?? '',
      clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? '',
    }),
    Credentials({
      credentials: { email: {}, password: {} },
      async authorize(credentials) {
        const parsed = VerifyCredentialsInput.safeParse(credentials);
        if (!parsed.success) return null;
        const { user } = await internalPost<{ user: UserDto | null }>(
          '/auth/verify-credentials',
          parsed.data,
        );
        return user
          ? { id: user.id, email: user.email, name: user.name, image: user.image ?? undefined }
          : null;
      },
    }),
  ],
  session: { strategy: 'jwt' },
  callbacks: {
    async signIn({ user, account, profile }) {
      if (account?.provider === 'google' && profile) {
        const payload: UpsertOAuthInput = {
          provider: 'google',
          sub: account.providerAccountId,
          email: profile.email!,
          name: profile.name ?? profile.email!,
          image: (profile as any).picture ?? null,
        };
        const upserted = await internalPost<UserDto>('/auth/upsert-oauth', payload);
        (user as any).id = upserted.id;
      }
      return true;
    },
    async jwt({ token, user }) {
      if (user?.id) {
        token.userId = user.id as string;
        token.email = user.email ?? token.email;
      }
      if (token.userId) {
        (token as any).apiToken = await signApiToken({
          id: token.userId as string,
          email: (token.email as string) ?? '',
        });
      }
      return token;
    },
    async session({ session, token }) {
      (session as any).userId = token.userId;
      (session as any).apiToken = (token as any).apiToken;
      return session;
    },
  },
  pages: { signIn: '/login' },
};

const result: NextAuthResult = NextAuth(config);
export const handlers: NextAuthResult['handlers'] = result.handlers;

export const signIn: NextAuthResult['signIn'] = result.signIn;

export const signOut: NextAuthResult['signOut'] = result.signOut;

export const auth: NextAuthResult['auth'] = result.auth;
