/** 创建并启动 job-queue Worker，日志转发至 projects-log。 */
import { createWorker, type WorkerOptions } from 'job-queue';
import { getLogger, LOG_SERVICE } from '../logging/index.js';
import { getQueueConfig } from './config.js';

const log = getLogger(LOG_SERVICE.WORKER);

export function createTranscribeWorker(
  options: Partial<WorkerOptions> = {},
) {
  return createWorker({
    ...getQueueConfig(),
    onLog(level, message, fields) {
      log[level](message, fields as Parameters<typeof log.info>[1]);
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
