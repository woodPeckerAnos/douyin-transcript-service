import Koa from 'koa';
import bodyParser from '@koa/bodyparser';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { transcribeRouter } from '../../src/routes/transcribe.js';

vi.mock('../../src/services/batch-processor.js', () => ({
  processBatch: vi.fn(),
}));

vi.mock('../../src/queue/producer.js', () => ({
  enqueueTranscribeBatch: vi.fn(),
}));

vi.mock('../../src/queue/config.js', () => ({
  isTranscribeQueueEnabled: vi.fn(),
}));

import { processBatch } from '../../src/services/batch-processor.js';
import { enqueueTranscribeBatch } from '../../src/queue/producer.js';
import { isTranscribeQueueEnabled } from '../../src/queue/config.js';

function createTestApp(): Koa {
  const app = new Koa();
  app.use(bodyParser());
  app.use(transcribeRouter.routes());
  app.use(transcribeRouter.allowedMethods());
  return app;
}

describe('HTTP routes', () => {
  const app = createTestApp();

  beforeEach(() => {
    vi.mocked(processBatch).mockReset();
    vi.mocked(enqueueTranscribeBatch).mockReset();
    vi.mocked(isTranscribeQueueEnabled).mockReturnValue(false);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('GET /health returns ok', async () => {
    const res = await request(app.callback()).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', queueEnabled: false });
  });

  it('GET /api/asr/providers lists registered backends', async () => {
    const res = await request(app.callback()).get('/api/asr/providers');
    expect(res.status).toBe(200);
    expect(res.body.providers).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: 'aliyun' }),
        expect.objectContaining({ id: 'local' }),
        expect.objectContaining({ id: 'volcano' }),
      ]),
    );
  });

  it('GET /api/storage/providers lists registered backends', async () => {
    const res = await request(app.callback()).get('/api/storage/providers');
    expect(res.status).toBe(200);
    expect(res.body.providers).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: 'aliyun-oss' }),
        expect.objectContaining({ id: 'custom' }),
      ]),
    );
  });

  it('POST /api/transcribe/batch validates empty links array', async () => {
    const res = await request(app.callback())
      .post('/api/transcribe/batch')
      .send({ links: [] });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Invalid request body');
  });

  it('POST /api/transcribe/batch processes synchronously by default', async () => {
    vi.mocked(processBatch).mockResolvedValue({
      total: 1,
      success: 1,
      failed: 0,
      skipped: 0,
      results: [
        {
          index: 0,
          input: 'https://v.douyin.com/test/',
          status: 'success',
          text: '识别文案',
        },
      ],
    });

    const payload = {
      links: ['https://v.douyin.com/test/'],
      options: { delayMs: 0 },
    };

    const res = await request(app.callback())
      .post('/api/transcribe/batch')
      .send(payload);

    expect(res.status).toBe(200);
    expect(processBatch).toHaveBeenCalledWith(payload.links, 0);
    expect(enqueueTranscribeBatch).not.toHaveBeenCalled();
    expect(res.body.mode).toBe('sync');
    expect(res.body.results[0].text).toBe('识别文案');
  });

  it('POST /api/transcribe/batch enqueues when queue is enabled', async () => {
    vi.mocked(isTranscribeQueueEnabled).mockReturnValue(true);
    vi.mocked(enqueueTranscribeBatch).mockResolvedValue({
      messageId: '1700000000000-0',
      traceId: 'trace-1',
      jobName: 'transcribe_batch',
      total: 2,
    });

    const payload = {
      links: ['https://v.douyin.com/a/', 'https://v.douyin.com/b/'],
      options: { delayMs: 500 },
    };

    const res = await request(app.callback())
      .post('/api/transcribe/batch')
      .send(payload);

    expect(res.status).toBe(202);
    expect(enqueueTranscribeBatch).toHaveBeenCalledWith(payload.links, {
      delayMs: 500,
    });
    expect(processBatch).not.toHaveBeenCalled();
    expect(res.body).toMatchObject({
      mode: 'async',
      messageId: '1700000000000-0',
      traceId: 'trace-1',
      total: 2,
    });
  });

  it('POST /api/transcribe/batch forces sync when options.sync is true', async () => {
    vi.mocked(isTranscribeQueueEnabled).mockReturnValue(true);
    vi.mocked(processBatch).mockResolvedValue({
      total: 1,
      success: 1,
      failed: 0,
      skipped: 0,
      results: [],
    });

    const res = await request(app.callback())
      .post('/api/transcribe/batch')
      .send({
        links: ['https://v.douyin.com/test/'],
        options: { sync: true },
      });

    expect(res.status).toBe(200);
    expect(processBatch).toHaveBeenCalled();
    expect(enqueueTranscribeBatch).not.toHaveBeenCalled();
    expect(res.body.mode).toBe('sync');
  });
});
