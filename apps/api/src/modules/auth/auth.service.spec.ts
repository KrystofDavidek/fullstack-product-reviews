import { AuthService, AuthRepository } from './auth.service';

const fakeRepo = () => {
  const users = new Map<string, any>();
  const repo: AuthRepository & { users: Map<string, any> } = {
    users,
    findByEmail: jest.fn(
      async (email: string) => [...users.values()].find((u) => u.email === email) ?? null,
    ),
    findByGoogleSub: jest.fn(
      async (sub: string) => [...users.values()].find((u) => u.googleSub === sub) ?? null,
    ),
    createCredentials: jest.fn(async (input: any) => {
      const u = {
        id: `u${users.size + 1}`,
        ...input,
        image: null,
        googleSub: null,
        createdAt: new Date().toISOString(),
      };
      users.set(u.id, u);
      return u;
    }),
    upsertOAuth: jest.fn(async (input: any) => {
      const existing =
        [...users.values()].find((u) => u.googleSub === input.sub) ??
        [...users.values()].find((u) => u.email === input.email);
      if (existing) {
        existing.googleSub = input.sub;
        existing.name = input.name;
        existing.image = input.image ?? existing.image;
        return existing;
      }
      const u = {
        id: `u${users.size + 1}`,
        email: input.email,
        name: input.name,
        image: input.image ?? null,
        passwordHash: null,
        googleSub: input.sub,
        createdAt: new Date().toISOString(),
      };
      users.set(u.id, u);
      return u;
    }),
  };
  return repo;
};

describe('AuthService', () => {
  it('register hashes password and stores user', async () => {
    const repo = fakeRepo();
    const svc = new AuthService(repo);
    const u = await svc.register({ email: 'a@b.c', password: 'password1', name: 'A' });
    expect(repo.createCredentials).toHaveBeenCalled();
    const stored = [...(repo as any).users.values()][0];
    expect(stored.passwordHash).not.toEqual('password1');
    expect(u.email).toBe('a@b.c');
  });

  it('register rejects duplicate email', async () => {
    const repo = fakeRepo();
    const svc = new AuthService(repo);
    await svc.register({ email: 'a@b.c', password: 'password1', name: 'A' });
    await expect(
      svc.register({ email: 'a@b.c', password: 'password2', name: 'B' }),
    ).rejects.toMatchObject({ status: 409 });
  });

  it('verifyCredentials returns user on match and null on mismatch', async () => {
    const repo = fakeRepo();
    const svc = new AuthService(repo);
    await svc.register({ email: 'a@b.c', password: 'password1', name: 'A' });
    expect(await svc.verifyCredentials({ email: 'a@b.c', password: 'password1' })).not.toBeNull();
    expect(await svc.verifyCredentials({ email: 'a@b.c', password: 'wrong' })).toBeNull();
  });

  it('upsertOAuth links existing email account', async () => {
    const repo = fakeRepo();
    const svc = new AuthService(repo);
    await svc.register({ email: 'a@b.c', password: 'password1', name: 'A' });
    const u = await svc.upsertOAuth({
      provider: 'google',
      sub: 'g1',
      email: 'a@b.c',
      name: 'A',
      image: null,
    });
    expect([...(repo as any).users.values()][0].googleSub).toBe('g1');
    expect(u.email).toBe('a@b.c');
  });
});
