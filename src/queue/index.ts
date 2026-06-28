/**
 * job-queue 集成层：封装本地 Redis Streams 队列的配置、入队与消费。
 * env 由 queue/config.ts 与 job-queue 库共同读取（REDIS_*、QUEUE_NAME 等）。
 */
export { isTranscribeQueueEnabled, getQueueConfig } from './config.js';
export { JOB_FETCH_TRANSCRIPT, JOB_TRANSCRIBE_BATCH, type FetchTranscriptJobPayload, type TranscribeBatchJobPayload } from './jobs.js';
export {
  enqueueTranscribeBatch,
  type EnqueueTranscribeBatchResult,
} from './producer.js';
export { registerTranscribeHandlers } from './handlers.js';
export { createTranscribeWorker, startTranscribeWorker } from './worker.js';
