/**
 * 队列相关 env 的单一入口（与 src/config.ts 中的应用配置分离）。
 */
import { queueConfigFromEnv, type QueueConfig } from 'job-queue';

/** Whether batch requests should be enqueued instead of processed inline. */
export function isTranscribeQueueEnabled(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  return env.TRANSCRIBE_USE_QUEUE === 'true';
}

export function getQueueConfig(env: NodeJS.ProcessEnv = process.env): QueueConfig {
  const config = queueConfigFromEnv(env);
  return {
    ...config,
    queueName: env.QUEUE_NAME ?? 'transcript',
  };
}
