import { randomUUID } from 'node:crypto';
import { enqueueJob, type JobPayload } from 'job-queue';
import { getQueueConfig } from './config.js';
import {
  JOB_TRANSCRIBE_BATCH,
  type TranscribeBatchJobPayload,
} from './jobs.js';

export interface EnqueueTranscribeBatchResult {
  messageId: string;
  traceId: string;
  jobName: string;
  total: number;
}

export async function enqueueTranscribeBatch(
  links: string[],
  options: { delayMs?: number; traceId?: string } = {},
): Promise<EnqueueTranscribeBatchResult> {
  const traceId = options.traceId ?? randomUUID();
  const payload = {
    links,
    ...(options.delayMs !== undefined ? { delayMs: options.delayMs } : {}),
  } satisfies TranscribeBatchJobPayload as JobPayload;

  const messageId = await enqueueJob(
    getQueueConfig(),
    JOB_TRANSCRIBE_BATCH,
    payload,
    { trigger: 'manual', traceId },
  );

  return {
    messageId,
    traceId,
    jobName: JOB_TRANSCRIBE_BATCH,
    total: links.length,
  };
}
