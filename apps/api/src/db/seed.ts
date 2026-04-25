import 'dotenv/config';
import * as argon2 from 'argon2';
import { sql } from 'drizzle-orm';
import { createDb } from './client';
import { users, products, reviews } from './schema';

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL not set');
  const { db, pool } = createDb(url);

  await db.execute(sql`TRUNCATE TABLE reviews, products RESTART IDENTITY CASCADE`);

  const hash = await argon2.hash('password1', { type: argon2.argon2id });
  const [u1] = await db
    .insert(users)
    .values({ email: 'alice@example.com', name: 'Alice', passwordHash: hash })
    .onConflictDoUpdate({ target: users.email, set: { name: 'Alice' } })
    .returning();
  const [u2] = await db
    .insert(users)
    .values({ email: 'bob@example.com', name: 'Bob', googleSub: 'google-bob' })
    .onConflictDoUpdate({ target: users.email, set: { name: 'Bob' } })
    .returning();
  const [u3] = await db
    .insert(users)
    .values({
      email: 'carol@example.com',
      name: 'Carol',
      passwordHash: hash,
      googleSub: 'google-carol',
    })
    .onConflictDoUpdate({ target: users.email, set: { name: 'Carol' } })
    .returning();

  const productImages: Array<{ name: string; description: string; imageUrl: string }> = [
    {
      name: 'Ceramic Pour-Over Set',
      description: 'A handcrafted matte stoneware pour-over kit. Slow mornings, slow coffee.',
      imageUrl:
        'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=800&q=80&auto=format&fit=crop',
    },
    {
      name: 'Linen Apron',
      description:
        'Heavyweight stonewashed linen with cross-back straps. Made for the kitchen, lived-in by week two.',
      imageUrl:
        'https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?w=800&q=80&auto=format&fit=crop',
    },
    {
      name: 'Soy Candle, Fig & Cedar',
      description:
        'A soft, woody scent that fills a room without shouting. 60 hours of clean burn.',
      imageUrl:
        'https://images.unsplash.com/photo-1572726729207-a78d6feb18d7?w=800&q=80&auto=format&fit=crop',
    },
    {
      name: 'Walnut Cutting Board',
      description:
        'Single-slab black walnut, hand-finished with food-safe oil. Heirloom-grade everyday tool.',
      imageUrl:
        'https://images.unsplash.com/photo-1574316071802-0d684efa7bf5?w=800&q=80&auto=format&fit=crop',
    },
    {
      name: 'Wool Felt Slippers',
      description:
        'Boiled wool, leather sole, single-piece construction. The best gift you ever gave yourself.',
      imageUrl:
        'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=800&q=80&auto=format&fit=crop',
    },
    {
      name: 'Glass Spray Bottle',
      description:
        'Refillable amber glass with a brushed aluminium trigger. Keep one for everything.',
      imageUrl:
        'https://images.unsplash.com/photo-1556228720-195a672e8a03?w=800&q=80&auto=format&fit=crop',
    },
    {
      name: 'Cotton Tote, Natural',
      description:
        '12oz heavyweight canvas. Reinforced handles. Will outlast three of your wardrobes.',
      imageUrl:
        'https://images.unsplash.com/photo-1591561954555-607968c989ab?w=800&q=80&auto=format&fit=crop',
    },
    {
      name: 'Brass Reading Lamp',
      description:
        'Articulating arm, dimmable warm LED, weighted base. Built like a piece of furniture.',
      imageUrl:
        'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=800&q=80&auto=format&fit=crop',
    },
    {
      name: 'Speckled Mug, Set of 2',
      description:
        'Stoneware with a speckled glaze, lightly oversized. Coffee, tea, soup, late-night snacks.',
      imageUrl:
        'https://images.unsplash.com/photo-1514228742587-6b1558fcca3d?w=800&q=80&auto=format&fit=crop',
    },
    {
      name: 'Linen Throw Blanket',
      description: 'Stonewashed European linen, generous size, gets softer with every wash.',
      imageUrl:
        'https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?w=800&q=80&auto=format&fit=crop',
    },
  ];
  const productSeedRows = productImages.map((p, i) => ({
    slug: `product-${i + 1}`,
    name: p.name,
    description: p.description,
    imageUrl: p.imageUrl,
  }));
  const created = await db.insert(products).values(productSeedRows).returning();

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
