import { getPool, transcriptRef } from '../../db/pool.js';
import type {
  TranscriptValidator,
  TranscriptionDecision,
} from './types.js';

export class DbTranscriptValidator implements TranscriptValidator {
  constructor(private readonly skipRecognized: boolean) {}

  async evaluate(videoId: string): Promise<TranscriptionDecision> {
    if (!this.skipRecognized) {
      return { action: 'proceed' };
    }

    const pool = getPool();
    const result = await pool.query<{ video_id: string }>(
      'SELECT video_id FROM transcripts WHERE video_id = $1',
      [videoId],
    );

    if (result.rows.length === 0) {
      return { action: 'proceed' };
    }

    return {
      action: 'skip',
      reason: 'already_recognized',
      filePath: transcriptRef(videoId),
    };
  }

  async markRecognized(_videoId: string, _filePath: string): Promise<void> {
    // save() 已 upsert transcripts 表，无需额外索引维护。
  }
}
