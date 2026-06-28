import { registerHandler, type JobMessage } from 'job-queue';
import { processBatch } from '../services/batch-processor.js';
import {
  JOB_TRANSCRIBE_BATCH,
  type TranscribeBatchJobPayload,
} from './jobs.js';

function parseBatchPayload(message: JobMessage): TranscribeBatchJobPayload {
  const links = message.payload.links;
  if (!Array.isArray(links) || links.length === 0) {
    throw new Error('[transcribe_batch] payload.links 必须是非空数组');
  }

  for (const link of links) {
    if (typeof link !== 'string' || link.trim() === '') {
      throw new Error('[transcribe_batch] payload.links 包含无效链接');
    }
  }

  const delayMs = message.payload.delayMs;
  if (delayMs !== undefined && (typeof delayMs !== 'number' || delayMs < 0)) {
    throw new Error('[transcribe_batch] payload.delayMs 必须是非负整数');
  }

  return {
    links,
    ...(delayMs !== undefined ? { delayMs } : {}),
  };
}

export function registerTranscribeHandlers(): void {
  registerHandler(JOB_TRANSCRIBE_BATCH, async (message: JobMessage) => {
    const { links, delayMs } = parseBatchPayload(message);
    await processBatch(links, delayMs);
  });
}
