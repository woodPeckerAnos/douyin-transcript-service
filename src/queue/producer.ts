/**
 * 入队：将每条分享链接拆成独立的 fetch_transcript 任务写入 Redis Streams。
 * API 返回 202 时使用；traceId 贯穿同一批次的所有任务便于日志关联。
 */
import { randomUUID } from 'node:crypto';
import { enqueueJob, type JobPayload } from 'job-queue';
import { getLogger, LOG_SERVICE } from '../logging/index.js';
import { resolveVideoIdFromInput } from '../services/douyin.js';
import { getQueueConfig } from './config.js';
import { JOB_FETCH_TRANSCRIPT } from './jobs.js';

const log = getLogger(LOG_SERVICE.API);

export interface EnqueueTranscribeBatchResult {
  messageId: string;
  traceId: string;
  jobName: string;
  total: number;
}

export async function enqueueTranscribeBatch(
  links: string[],
  options: { delayMs?: number; traceId?: string; platform?: string } = {},
): Promise<EnqueueTranscribeBatchResult> {
  const traceId = options.traceId ?? randomUUID();
  const config = getQueueConfig();
  const platform = options.platform ?? 'douyin';
  let lastMessageId = 'unknown';

  for (const link of links) {
    const videoUrl = link.trim();
    const resolvedId = await resolveVideoIdFromInput(videoUrl);
    const videoId = resolvedId ?? videoUrl;
    const payload = {
      platform,
      videoId,
      videoUrl,
    } satisfies JobPayload;

    lastMessageId = await enqueueJob(
      config,
      JOB_FETCH_TRANSCRIPT,
      payload,
      { trigger: 'manual', traceId },
    );
  }

  log.info('Transcript jobs enqueued', {
    trace_id: traceId,
    job_id: lastMessageId,
    job_name: JOB_FETCH_TRANSCRIPT,
    context: { total: links.length, delay_ms: options.delayMs ?? null },
  });

  return {
    messageId: lastMessageId,
    traceId,
    jobName: JOB_FETCH_TRANSCRIPT,
    total: links.length,
  };
}
