/**
 * REST 路由：批量转写 API。
 *
 * TRANSCRIBE_USE_QUEUE=true 且未指定 options.sync 时返回 202 并入队；
 * 否则同步调用 batch-processor，响应体含完整 results。
 */
import Router from '@koa/router';
import { z } from 'zod';
import { getLogger, LOG_SERVICE } from '../logging/index.js';
import { processBatch } from '../services/batch-processor.js';
import { listAsrProviders } from '../services/asr/index.js';
import { listStorageProviders } from '../services/storage/index.js';
import {
  enqueueTranscribeBatch,
  isTranscribeQueueEnabled,
} from '../queue/index.js';

const log = getLogger(LOG_SERVICE.API);

const batchRequestSchema = z.object({
  links: z.array(z.string().min(1)).min(1).max(100),
  options: z
    .object({
      delayMs: z.number().int().nonnegative().optional(),
      /** true 时同步处理；false 或未设置时在队列启用下入队 */
      sync: z.boolean().optional(),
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
  const useQueue = isTranscribeQueueEnabled() && options?.sync !== true;
  const requestId = ctx.state.requestId as string | undefined;

  if (useQueue) {
    const enqueued = await enqueueTranscribeBatch(links, {
      delayMs: options?.delayMs,
    });
    ctx.status = 202;
    ctx.body = {
      mode: 'async',
      ...enqueued,
    };

    log.info('Batch transcribe request accepted', {
      request_id: requestId,
      trace_id: enqueued.traceId,
      job_id: enqueued.messageId,
      job_name: enqueued.jobName,
      context: { mode: 'async', total: links.length },
    });
    return;
  }

  const startedAt = Date.now();
  const result = await processBatch(links, options?.delayMs);

  log.info('Batch transcribe request completed', {
    request_id: requestId,
    duration_ms: Date.now() - startedAt,
    context: {
      mode: 'sync',
      total: result.total,
      success: result.success,
      failed: result.failed,
      skipped: result.skipped,
    },
  });

  ctx.body = {
    mode: 'sync',
    ...result,
  };
});

transcribeRouter.get('/health', async (ctx) => {
  ctx.body = {
    status: 'ok',
    queueEnabled: isTranscribeQueueEnabled(),
  };
});
