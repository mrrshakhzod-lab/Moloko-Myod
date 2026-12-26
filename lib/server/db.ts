import { attachDatabasePool } from '@vercel/functions';
import pg from 'pg';
import { migrate } from './schema.ts';

// int8 (Telegram ID, count, sum) — hammasi 2^53 dan kichik, oddiy son bo'lib qaytsin.
pg.types.setTypeParser(20, Number);
pg.types.setTypeParser(1700, Number);

export type Db = pg.Pool | pg.PoolClient;

const holder = globalThis as unknown as { __pool?: pg.Pool; __ready?: Promise<void> };

function pool(): pg.Pool {
  if (!holder.__pool) {
    const connectionString = process.env.DATABASE_URL ?? process.env.POSTGRES_URL;
    if (!connectionString) throw new Error('DATABASE_URL sozlanmagan');
    holder.__pool = new pg.Pool({ connectionString, max: 5, idleTimeoutMillis: 5_000 });
    attachDatabasePool(holder.__pool);
    // Bo'sh turgan ulanish uzilsa, butun server yiqilmasin: keyingi so'rov yangisini ochadi.
    holder.__pool.on('error', (e) => console.error('baza ulanishi:', e.message));
  }
  return holder.__pool;
}

/** Jadvallar birinchi murojaatda o'zi yaratiladi, qo'lda hech narsa qilish shart emas. */
export async function db(): Promise<pg.Pool> {
  const p = pool();
  holder.__ready ??= migrate(p).catch((e) => {
    holder.__ready = undefined;
    throw e;
  });
  await holder.__ready;
  return p;
}

export async function transaction<T>(fn: (c: pg.PoolClient) => Promise<T>): Promise<T> {
  const client = await (await db()).connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}
