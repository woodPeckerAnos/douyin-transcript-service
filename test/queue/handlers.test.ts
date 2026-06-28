import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearHandlers, getHandler, type JobMessage } from 'job-queue';
import { registerTranscribeHandlers } from '../../src/queue/handlers.js';
import { JOB_FETCH_TRANSCRIPT } from '../../src/queue/jobs.js';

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

  it('registers fetch_transcript handler that calls processBatch', async () => {
    vi.mocked(processBatch).mockResolvedValue({
      total: 1,
      success: 1,
      failed: 0,
      skipped: 0,
      results: [],
    });

    const handler = getHandler(JOB_FETCH_TRANSCRIPT);
    expect(handler).toBeTypeOf('function');

    const message: JobMessage = {
      jobName: JOB_FETCH_TRANSCRIPT,
      payload: {
        platform: 'douyin',
        videoId: '7123456789012345678',
        videoUrl: 'https://www.douyin.com/video/7123456789012345678',
        sourceJob: 'douyin_search',
      },
      triggeredAt: new Date().toISOString(),
      trigger: 'pipeline',
      traceId: 'trace-1',
    };

    await handler!(message);

    expect(processBatch).toHaveBeenCalledWith([
      'https://www.douyin.com/video/7123456789012345678',
    ]);
  });

  it('rejects missing payload.videoUrl', async () => {
    const handler = getHandler(JOB_FETCH_TRANSCRIPT);
    await expect(
      handler!({
        jobName: JOB_FETCH_TRANSCRIPT,
        payload: {
          platform: 'douyin',
          videoId: '7123456789012345678',
        },
        triggeredAt: new Date().toISOString(),
        trigger: 'pipeline',
      }),
    ).rejects.toThrow('payload.videoUrl 必填');
  });
});
