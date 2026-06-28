import pg from 'pg';

const { Pool } = pg;

let pool: pg.Pool | null = null;

export function isDatabaseEnabled(): boolean {
  return Boolean(process.env.DATABASE_URL?.trim());
}

export function getPool(): pg.Pool {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) {
    throw new Error('DATABASE_URL 未配置');
  }

  if (!pool) {
    pool = new Pool({ connectionString: url });
  }
  return pool;
}

export async function closePool(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = null;
  }
}

export function resetPoolForTests(): void {
  pool = null;
}

export const TRANSCRIPT_REF_PREFIX = 'db:video:';

export function transcriptRef(videoId: string): string {
  return `${TRANSCRIPT_REF_PREFIX}${videoId}`;
}

export function parseTranscriptRef(ref: string): string | null {
  if (!ref.startsWith(TRANSCRIPT_REF_PREFIX)) {
    return null;
  }
  return ref.slice(TRANSCRIPT_REF_PREFIX.length);
}
