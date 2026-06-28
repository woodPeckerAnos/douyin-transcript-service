import { registerHandler, type JobMessage } from 'job-queue';
import { getLogger, LOG_SERVICE } from '../logging/index.js';
import { processBatch } from '../services/batch-processor.js';
import {
  JOB_TRANSCRIBE_BATCH,
  type TranscribeBatchJobPayload,
} from './jobs.js';

const log = getLogger(LOG_SERVICE.WORKER);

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
    const startedAt = Date.now();

    log.info('Batch transcribe job started', {
      trace_id: message.traceId,
      job_name: message.jobName,
      context: { total: links.length, delay_ms: delayMs ?? null },
    });

    const result = await processBatch(links, delayMs);

    log.info('Batch transcribe job finished', {
      trace_id: message.traceId,
      job_name: message.jobName,
      duration_ms: Date.now() - startedAt,
      context: {
        total: result.total,
        success: result.success,
        failed: result.failed,
        skipped: result.skipped,
        task_dir: result.taskDir ?? null,
      },
    });
  });
}
