/**
 * 可选 PostgreSQL 初始化：DATABASE_URL 存在时执行 db/migrations 下的 SQL。
 * API 与 Worker 启动时均调用，保证表结构就绪。
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getLogger, LOG_SERVICE } from '../logging/index.js';
import { getPool } from './pool.js';

const log = getLogger(LOG_SERVICE.API);

const projectRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../..',
);

export async function runMigrations(): Promise<void> {
  const pool = getPool();

  await pool.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `);

  const migrationsDir = path.join(projectRoot, 'migrations');
  const files = (await fs.readdir(migrationsDir))
    .filter((file) => file.endsWith('.sql'))
    .sort();

  for (const file of files) {
    const { rows } = await pool.query(
      'SELECT 1 FROM schema_migrations WHERE version = $1',
      [file],
    );
    if (rows.length > 0) {
      continue;
    }

    const sql = await fs.readFile(path.join(migrationsDir, file), 'utf8');
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(sql);
      await client.query(
        'INSERT INTO schema_migrations (version) VALUES ($1)',
        [file],
      );
      await client.query('COMMIT');
      log.info('Database migration applied', {
        context: { migration: file },
      });
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
}

export async function initDatabase(): Promise<void> {
  if (!process.env.DATABASE_URL?.trim()) {
    log.debug('Database initialization skipped', {
      context: { reason: 'DATABASE_URL not configured' },
    });
    return;
  }

  await runMigrations();
  log.info('Database initialized', {
    context: { provider: 'postgresql' },
  });
}
