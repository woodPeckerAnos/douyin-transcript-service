/**
 * 队列任务处理器：fetch_transcript → processBatch（单链接）。
 * 在 worker 启动前通过 registerTranscribeHandlers() 注册到 job-queue。
 */
import { registerHandler, type JobMessage } from 'job-queue';
import { getLogger, LOG_SERVICE } from '../logging/index.js';
import { processBatch } from '../services/batch-processor.js';
import {
  JOB_FETCH_TRANSCRIPT,
  type FetchTranscriptJobPayload,
} from './jobs.js';

const log = getLogger(LOG_SERVICE.WORKER);

function parseFetchTranscriptPayload(
  message: JobMessage,
): FetchTranscriptJobPayload {
  const platform = message.payload.platform;
  const videoUrl = message.payload.videoUrl;
  const videoIdRaw = message.payload.videoId;

  if (typeof platform !== 'string' || !platform.trim()) {
    throw new Error('[fetch_transcript] payload.platform 必填');
  }
  if (typeof videoUrl !== 'string' || !videoUrl.trim()) {
    throw new Error('[fetch_transcript] payload.videoUrl 必填');
  }
  if (typeof videoIdRaw !== 'string' || !videoIdRaw.trim()) {
    throw new Error('[fetch_transcript] payload.videoId 必填');
  }

  const videoId = videoIdRaw.trim();

  const sourceJob =
    typeof message.payload.sourceJob === 'string'
      ? message.payload.sourceJob
      : undefined;
  const searchBatchId =
    typeof message.payload.searchBatchId === 'string'
      ? message.payload.searchBatchId
      : undefined;

  return {
    platform: platform.trim(),
    videoId,
    videoUrl: videoUrl.trim(),
    ...(sourceJob ? { sourceJob } : {}),
    ...(searchBatchId ? { searchBatchId } : {}),
  };
}

export function registerTranscribeHandlers(): void {
  registerHandler(JOB_FETCH_TRANSCRIPT, async (message: JobMessage) => {
    const payload = parseFetchTranscriptPayload(message);
    const startedAt = Date.now();

    log.info('Transcript job started', {
      trace_id: message.traceId,
      job_name: message.jobName,
      context: {
        platform: payload.platform,
        video_id: payload.videoId,
        source_job: payload.sourceJob ?? null,
      },
    });

    const result = await processBatch([payload.videoUrl]);

    log.info('Transcript job finished', {
      trace_id: message.traceId,
      job_name: message.jobName,
      duration_ms: Date.now() - startedAt,
      context: {
        platform: payload.platform,
        video_id: payload.videoId,
        success: result.success,
        failed: result.failed,
        skipped: result.skipped,
        task_dir: result.taskDir ?? null,
      },
    });

    if (result.failed > 0) {
      const firstError = result.results.find((item) => item.status === 'failed');
      throw new Error(firstError?.error ?? 'Transcript job failed');
    }
  });
}
