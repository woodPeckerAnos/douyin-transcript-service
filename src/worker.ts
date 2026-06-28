/**
 * 队列 Worker 入口：消费 Redis Streams 中的转写任务。
 * 与 API 进程分离部署，共享同一套 batch-processor 与存储/校验模块。
 */
import { getConfig } from './config.js';
import { initDatabase } from './db/migrate.js';
import { getLogger, LOG_SERVICE } from './logging/index.js';
import { getAsrProvider } from './services/asr/index.js';
import { registerTranscribeHandlers, startTranscribeWorker } from './queue/index.js';

const log = getLogger(LOG_SERVICE.WORKER);

async function main(): Promise<void> {
  getConfig();
  await initDatabase();
  const asr = getAsrProvider();

  registerTranscribeHandlers();

  log.info('Worker process starting', {
    context: {
      asr_provider: asr.id,
      queue_name: process.env.QUEUE_NAME ?? 'jobs',
    },
  });

  await startTranscribeWorker();
}

main().catch((error) => {
  log.fatal('Failed to start worker process', { error });
  process.exit(1);
});
