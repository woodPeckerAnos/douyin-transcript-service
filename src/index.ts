import Koa from 'koa';
import bodyParser from '@koa/bodyparser';
import { initDatabase } from './db/migrate.js';
import { transcribeRouter } from './routes/transcribe.js';
import { getConfig, getPort } from './config.js';
import { getAsrProvider } from './services/asr/index.js';

async function main(): Promise<void> {
  getConfig();
  await initDatabase();
  const asr = getAsrProvider();

  const app = new Koa();

  app.use(async (ctx, next) => {
    try {
      await next();
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Internal server error';
      ctx.status = 500;
      ctx.body = { error: message };
    }
  });

  app.use(
    bodyParser({
      jsonLimit: '1mb',
      enableTypes: ['json'],
    }),
  );

  app.use(transcribeRouter.routes());
  app.use(transcribeRouter.allowedMethods());

  const port = getPort();
  app.listen(port, () => {
    console.log(`Douyin transcript service listening on http://localhost:${port}`);
    console.log(`  ASR provider: ${asr.id} (${asr.name})`);
    console.log(`  POST /api/transcribe/batch  (async when TRANSCRIBE_USE_QUEUE=true)`);
    console.log(`  GET  /api/asr/providers`);
    console.log(`  GET  /api/storage/providers`);
    console.log(`  GET  /health`);
    console.log(`  Worker: npm run worker`);
  });
}

main().catch((error) => {
  console.error('Failed to start server:', error);
  process.exit(1);
});
