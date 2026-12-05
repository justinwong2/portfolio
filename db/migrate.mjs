// Runs one SQL file against the database in .env.local:  node db/migrate.mjs db/0001_garden_stones.sql
import { readFileSync } from 'node:fs';
import { config } from 'dotenv';
import { db } from '@vercel/postgres';

config({ path: '.env.local' });

const file = process.argv[2];
if (!file) {
  console.error('Usage: node db/migrate.mjs <file.sql>');
  process.exit(1);
}

const client = await db.connect();
try {
  await client.query('BEGIN');
  await client.query(readFileSync(file, 'utf8'));
  await client.query('COMMIT');
  const { rows } = await client.query(
    "SELECT column_name, data_type, is_nullable, column_default FROM information_schema.columns WHERE table_name = 'messages' ORDER BY ordinal_position",
  );
  console.table(rows);
} catch (error) {
  await client.query('ROLLBACK');
  throw error;
} finally {
  client.release();
}
