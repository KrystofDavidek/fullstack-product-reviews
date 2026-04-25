import 'dotenv/config';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { createDb } from './client';

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL not set');
  const { db, pool } = createDb(url);
  await migrate(db, { migrationsFolder: './src/db/migrations' });
  await pool.end();
  console.log('migrations applied');
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
