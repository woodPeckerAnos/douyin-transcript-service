/** job-queue 中注册的任务名与 payload 结构 */
export const JOB_FETCH_TRANSCRIPT = 'fetch_transcript';

/** @deprecated Use {@link JOB_FETCH_TRANSCRIPT}. Kept for HTTP batch responses. */
export const JOB_TRANSCRIBE_BATCH = 'transcribe_batch';

export interface FetchTranscriptJobPayload {
  platform: string;
  videoId: string;
  videoUrl: string;
  sourceJob?: string;
  searchBatchId?: string;
}

/** @deprecated HTTP-only batch shape */
export interface TranscribeBatchJobPayload {
  links: string[];
  delayMs?: number;
}
