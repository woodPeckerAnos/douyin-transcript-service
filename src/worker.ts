import { getConfig } from './config.js';
import { initDatabase } from './db/migrate.js';
import { getAsrProvider } from './services/asr/index.js';
import { registerTranscribeHandlers, startTranscribeWorker } from './queue/index.js';

async function main(): Promise<void> {
  getConfig();
  await initDatabase();
  const asr = getAsrProvider();

  registerTranscribeHandlers();

  console.log('Douyin transcript worker starting');
  console.log(`  ASR provider: ${asr.id} (${asr.name})`);
  console.log(`  Queue: ${process.env.QUEUE_NAME ?? 'jobs'}`);

  await startTranscribeWorker();
}

main().catch((error) => {
  console.error('Failed to start worker:', error);
  process.exit(1);
});
