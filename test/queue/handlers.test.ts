import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearHandlers, getHandler, type JobMessage } from 'job-queue';
import { registerTranscribeHandlers } from '../../src/queue/handlers.js';
import { JOB_TRANSCRIBE_BATCH } from '../../src/queue/jobs.js';

vi.mock('../../src/services/batch-processor.js', () => ({
  processBatch: vi.fn(),
}));

import { processBatch } from '../../src/services/batch-processor.js';

describe('registerTranscribeHandlers', () => {
  beforeEach(() => {
    clearHandlers();
    vi.mocked(processBatch).mockReset();
    registerTranscribeHandlers();
  });

  it('registers transcribe_batch handler that calls processBatch', async () => {
    vi.mocked(processBatch).mockResolvedValue({
      total: 1,
      success: 1,
      failed: 0,
      skipped: 0,
      results: [],
    });

    const handler = getHandler(JOB_TRANSCRIBE_BATCH);
    expect(handler).toBeTypeOf('function');

    const message: JobMessage = {
      jobName: JOB_TRANSCRIBE_BATCH,
      payload: {
        links: ['https://v.douyin.com/test/'],
        delayMs: 0,
      },
      triggeredAt: new Date().toISOString(),
      trigger: 'manual',
    };

    await handler!(message);

    expect(processBatch).toHaveBeenCalledWith(['https://v.douyin.com/test/'], 0);
  });

  it('rejects invalid payload.links', async () => {
    const handler = getHandler(JOB_TRANSCRIBE_BATCH);
    await expect(
      handler!({
        jobName: JOB_TRANSCRIBE_BATCH,
        payload: { links: [] },
        triggeredAt: new Date().toISOString(),
        trigger: 'manual',
      }),
    ).rejects.toThrow('payload.links 必须是非空数组');
  });
});
