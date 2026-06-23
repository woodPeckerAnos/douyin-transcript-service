import type { AsrTranscribeResponse } from '../asr/types.js';

export interface TranscriptRecord {
  videoId: string;
  input: string;
  rawTitle: string;
  title: string;
  description: string;
  tags: string[];
  text: string;
  shareUrl?: string;
  recognizedAt: string;
  asr?: Pick<AsrTranscribeResponse, 'provider' | 'segments' | 'meta'>;
}

export interface TranscriptStorageBatch {
  readonly rootDir: string;
  readonly taskDir: string;
  save(record: TranscriptRecord): Promise<string>;
}

/** Local persistence for transcript records. */
export interface TranscriptStorage {
  readonly enabled: boolean;
  readonly rootDir: string;
  beginBatch(startedAt?: Date): Promise<TranscriptStorageBatch>;
  load(filePath: string): Promise<TranscriptRecord>;
}
