import 'dotenv/config';
import * as argon2 from 'argon2';
import { createDb } from './client';
import { users, products, reviews } from './schema';

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL not set');
  const { db, pool } = createDb(url);

  const hash = await argon2.hash('password1', { type: argon2.argon2id });
  const [u1] = await db
    .insert(users)
    .values({ email: 'alice@example.com', name: 'Alice', passwordHash: hash })
    .returning();
  const [u2] = await db
    .insert(users)
    .values({ email: 'bob@example.com', name: 'Bob', googleSub: 'google-bob' })
    .returning();
  const [u3] = await db
    .insert(users)
    .values({
      email: 'carol@example.com',
      name: 'Carol',
      passwordHash: hash,
      googleSub: 'google-carol',
    })
    .returning();

  const productSeeds = Array.from({ length: 10 }).map((_, i) => ({
    slug: `product-${i + 1}`,
    name: `Product ${i + 1}`,
    description: `Description for product ${i + 1}.`,
    imageUrl: null,
  }));
  const created = await db.insert(products).values(productSeeds).returning();

  const reviewers = [u1, u2, u3].filter((x): x is NonNullable<typeof x> => Boolean(x));
  for (const p of created.slice(0, 6)) {
    const count = p.slug === 'product-1' ? 3 : 1;
    for (let i = 0; i < count; i++) {
      const u = reviewers[i % reviewers.length]!;
      await db.insert(reviews).values({
        productId: p.id,
        userId: u.id,
        rating: ((i % 5) + 1) as 1 | 2 | 3 | 4 | 5,
        title: `Solid ${p.name}`,
        body: `${u.name} thinks ${p.name} is good.`,
      });
    }
  }

  await pool.end();
  console.log('seeded');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
