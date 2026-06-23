import Router from '@koa/router';
import { z } from 'zod';
import { processBatch } from '../services/batch-processor.js';
import { listAsrProviders } from '../services/asr/index.js';
import { listStorageProviders } from '../services/storage/index.js';

const batchRequestSchema = z.object({
  links: z.array(z.string().min(1)).min(1).max(100),
  options: z
    .object({
      delayMs: z.number().int().nonnegative().optional(),
    })
    .optional(),
});

export const transcribeRouter = new Router();

transcribeRouter.get('/api/asr/providers', async (ctx) => {
  ctx.body = { providers: listAsrProviders() };
});

transcribeRouter.get('/api/storage/providers', async (ctx) => {
  ctx.body = { providers: listStorageProviders() };
});

transcribeRouter.post('/api/transcribe/batch', async (ctx) => {
  const body = ctx.request.body;
  const parsed = batchRequestSchema.safeParse(body);

  if (!parsed.success) {
    ctx.status = 400;
    ctx.body = {
      error: 'Invalid request body',
      details: parsed.error.flatten(),
    };
    return;
  }

  const { links, options } = parsed.data;
  ctx.body = await processBatch(links, options?.delayMs);
});

transcribeRouter.get('/health', async (ctx) => {
  ctx.body = { status: 'ok' };
});
