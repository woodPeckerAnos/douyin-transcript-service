import Koa from 'koa';
import bodyParser from '@koa/bodyparser';
import { initDatabase } from './db/migrate.js';
import { getLogger, LOG_SERVICE } from './logging/index.js';
import { httpLogMiddleware } from './logging/http-middleware.js';
import { transcribeRouter } from './routes/transcribe.js';
import { getConfig, getPort } from './config.js';
import { getAsrProvider } from './services/asr/index.js';

const log = getLogger(LOG_SERVICE.API);

async function main(): Promise<void> {
  getConfig();
  await initDatabase();
  const asr = getAsrProvider();

  const app = new Koa();

  app.use(httpLogMiddleware);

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
    log.info('HTTP server started', {
      context: {
        port,
        asr_provider: asr.id,
        endpoints: [
          'POST /api/transcribe/batch',
          'GET /api/asr/providers',
          'GET /api/storage/providers',
          'GET /health',
        ],
      },
    });
  });
}

main().catch((error) => {
  log.fatal('Failed to start HTTP server', { error });
  process.exit(1);
});
