export const JOB_TRANSCRIBE_BATCH = 'transcribe_batch';

export interface TranscribeBatchJobPayload {
  links: string[];
  delayMs?: number;
}
