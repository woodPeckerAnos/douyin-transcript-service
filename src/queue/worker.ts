import { createWorker, type WorkerOptions } from 'job-queue';
import { getQueueConfig } from './config.js';

export function createTranscribeWorker(
  options: Partial<WorkerOptions> = {},
) {
  return createWorker({
    ...getQueueConfig(),
    onLog(level, message, fields) {
      const line = JSON.stringify({
        timestamp: new Date().toISOString(),
        level,
        service: 'douyin-transcript-worker',
        message,
        ...fields,
      });
      const sink =
        level === 'error' || level === 'fatal' || level === 'warn'
          ? process.stderr
          : process.stdout;
      sink.write(`${line}\n`);
    },
    ...options,
  });
}

export async function startTranscribeWorker(
  options: Partial<WorkerOptions> = {},
): Promise<void> {
  const worker = createTranscribeWorker(options);
  await worker.start();
}
