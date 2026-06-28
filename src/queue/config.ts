import { queueConfigFromEnv, type QueueConfig } from 'job-queue';

/** Whether batch requests should be enqueued instead of processed inline. */
export function isTranscribeQueueEnabled(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  return env.TRANSCRIBE_USE_QUEUE === 'true';
}

export function getQueueConfig(env: NodeJS.ProcessEnv = process.env): QueueConfig {
  return queueConfigFromEnv(env);
}
