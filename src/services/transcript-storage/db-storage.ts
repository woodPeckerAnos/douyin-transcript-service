import { formatTaskTime } from '../../utils/task-time.js';
import {
  getPool,
  parseTranscriptRef,
  transcriptRef,
} from '../../db/pool.js';
import type {
  TranscriptRecord,
  TranscriptStorage,
  TranscriptStorageBatch,
} from './types.js';

interface TranscriptRow {
  video_id: string;
  input: string;
  raw_title: string;
  title: string;
  description: string;
  tags: string[];
  text: string;
  share_url: string | null;
  recognized_at: Date;
  asr: TranscriptRecord['asr'] | null;
}

function rowToRecord(row: TranscriptRow): TranscriptRecord {
  return {
    videoId: row.video_id,
    input: row.input,
    rawTitle: row.raw_title,
    title: row.title,
    description: row.description,
    tags: row.tags,
    text: row.text,
    shareUrl: row.share_url ?? undefined,
    recognizedAt: row.recognized_at.toISOString(),
    asr: row.asr ?? undefined,
  };
}

class DbTranscriptStorageBatch implements TranscriptStorageBatch {
  constructor(
    readonly rootDir: string,
    readonly taskDir: string,
    private readonly batchId: string,
    private readonly storage: DbTranscriptStorage,
  ) {}

  async save(record: TranscriptRecord): Promise<string> {
    await this.storage.saveRecord(record, this.batchId);
    return transcriptRef(record.videoId);
  }
}

export class DbTranscriptStorage implements TranscriptStorage {
  readonly enabled = true;
  readonly rootDir = 'postgres';

  async beginBatch(startedAt = new Date()): Promise<TranscriptStorageBatch> {
    const taskDir = `db:batch:${formatTaskTime(startedAt)}`;
    const pool = getPool();
    const result = await pool.query<{ id: string }>(
      `INSERT INTO transcript_batches (task_dir) VALUES ($1) RETURNING id`,
      [taskDir],
    );

    return new DbTranscriptStorageBatch(
      this.rootDir,
      taskDir,
      result.rows[0].id,
      this,
    );
  }

  async saveRecord(
    record: TranscriptRecord,
    batchId: string,
  ): Promise<void> {
    const pool = getPool();
    await pool.query(
      `INSERT INTO transcripts
         (video_id, batch_id, input, raw_title, title, description, tags,
          text, share_url, recognized_at, asr, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9, $10, $11::jsonb, now())
       ON CONFLICT (video_id) DO UPDATE SET
         batch_id = EXCLUDED.batch_id,
         input = EXCLUDED.input,
         raw_title = EXCLUDED.raw_title,
         title = EXCLUDED.title,
         description = EXCLUDED.description,
         tags = EXCLUDED.tags,
         text = EXCLUDED.text,
         share_url = EXCLUDED.share_url,
         recognized_at = EXCLUDED.recognized_at,
         asr = EXCLUDED.asr,
         updated_at = now()`,
      [
        record.videoId,
        batchId,
        record.input,
        record.rawTitle,
        record.title,
        record.description,
        JSON.stringify(record.tags),
        record.text,
        record.shareUrl ?? null,
        new Date(record.recognizedAt),
        record.asr ? JSON.stringify(record.asr) : null,
      ],
    );
  }

  async load(filePath: string): Promise<TranscriptRecord> {
    const videoId = parseTranscriptRef(filePath) ?? filePath;
    const pool = getPool();
    const result = await pool.query<TranscriptRow>(
      `SELECT video_id, input, raw_title, title, description, tags, text,
              share_url, recognized_at, asr
       FROM transcripts WHERE video_id = $1`,
      [videoId],
    );

    if (result.rows.length === 0) {
      throw new Error(`[transcript-storage] 未找到记录: ${filePath}`);
    }

    return rowToRecord(result.rows[0]);
  }
}
