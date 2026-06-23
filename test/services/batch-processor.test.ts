import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetConfigCacheForTests } from '../../src/config.js';
import {
  registerAsrProvider,
  resetAsrProviderCacheForTests,
} from '../../src/services/asr/index.js';
import { processBatch, processSingleLink } from '../../src/services/batch-processor.js';
import {
  MOCK_TITLE,
  MOCK_TRANSCRIPT,
  MOCK_VIDEO_ID,
  createCloudAsrProvider,
  createMockAsrProvider,
  createMockDownloadedVideo,
} from '../helpers/mocks.js';

vi.mock('../../src/services/douyin.js', () => ({
  downloadDouyinVideo: vi.fn(),
  cleanupDouyinTemp: vi.fn(),
}));

vi.mock('../../src/services/audio.js', () => ({
  extractAudioFromVideo: vi.fn(),
}));

vi.mock('../../src/services/storage/index.js', () => ({
  uploadFile: vi.fn(),
  deleteFile: vi.fn(),
}));

import { downloadDouyinVideo, cleanupDouyinTemp } from '../../src/services/douyin.js';
import { extractAudioFromVideo } from '../../src/services/audio.js';
import { uploadFile, deleteFile } from '../../src/services/storage/index.js';

describe('batch-processor full pipeline', () => {
  const mockVideo = createMockDownloadedVideo();
  const audioFile = '/tmp/douyin-test/video/audio.wav';

  beforeEach(() => {
    resetConfigCacheForTests();
    resetAsrProviderCacheForTests();
    vi.clearAllMocks();

    process.env.ASR_PROVIDER = 'local';
    process.env.LOCAL_ASR_ENDPOINT = 'http://127.0.0.1:8080/transcribe';
    process.env.REQUEST_DELAY_MS = '0';

    vi.mocked(downloadDouyinVideo).mockResolvedValue(mockVideo);
    vi.mocked(extractAudioFromVideo).mockResolvedValue(audioFile);
    vi.mocked(cleanupDouyinTemp).mockResolvedValue(undefined);

    registerAsrProvider(createMockAsrProvider());
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('runs single-link success flow: download → audio → ASR → cleanup', async () => {
    const result = await processSingleLink('https://v.douyin.com/test/', 0);

    expect(downloadDouyinVideo).toHaveBeenCalledWith('https://v.douyin.com/test/');
    expect(extractAudioFromVideo).toHaveBeenCalledWith(
      mockVideo.videoFile,
      mockVideo.tempDir,
    );
    expect(uploadFile).not.toHaveBeenCalled();
    expect(cleanupDouyinTemp).toHaveBeenCalledWith(mockVideo.tempDir);

    expect(result).toEqual({
      index: 0,
      input: 'https://v.douyin.com/test/',
      status: 'success',
      videoId: MOCK_VIDEO_ID,
      title: MOCK_TITLE,
      text: MOCK_TRANSCRIPT,
      asr: {
        provider: 'local',
        segments: expect.arrayContaining([
          expect.objectContaining({ text: MOCK_TRANSCRIPT }),
        ]),
        meta: expect.any(Object),
      },
    });
  });

  it('uses storage upload path for cloud ASR provider', async () => {
    const cloudProvider = createCloudAsrProvider();
    registerAsrProvider(cloudProvider);

    process.env.ASR_PROVIDER = 'aliyun';
    process.env.STORAGE_PROVIDER = 'aliyun-oss';
    process.env.ALIYUN_AK_ID = 'ak';
    process.env.ALIYUN_AK_SECRET = 'sk';
    process.env.NLS_APP_KEY = 'app';
    process.env.OSS_REGION = 'oss-cn-shanghai';
    process.env.OSS_BUCKET = 'bucket';
    resetConfigCacheForTests();
    resetAsrProviderCacheForTests();

    vi.mocked(uploadFile).mockResolvedValue({
      provider: 'aliyun-oss',
      objectKey: 'douyin-audio/7600361826030865707/audio.wav',
      fileLink: 'https://bucket.oss-cn-shanghai.aliyuncs.com/audio.wav',
    });
    vi.mocked(deleteFile).mockResolvedValue(undefined);

    const result = await processSingleLink('https://v.douyin.com/cloud/', 0);

    expect(uploadFile).toHaveBeenCalledWith(audioFile, MOCK_VIDEO_ID);
    expect(cloudProvider.transcribe).toHaveBeenCalledWith({
      fileLink: 'https://bucket.oss-cn-shanghai.aliyuncs.com/audio.wav',
    });
    expect(deleteFile).toHaveBeenCalledWith(
      'douyin-audio/7600361826030865707/audio.wav',
    );
    expect(result.status).toBe('success');
    expect(result.asr?.provider).toBe('aliyun');
  });

  it('returns failed status when download throws, without stopping batch', async () => {
    vi.mocked(downloadDouyinVideo).mockRejectedValueOnce(
      new Error('无法从URL中提取有效视频ID'),
    );

    const result = await processSingleLink('bad-link', 0);

    expect(result).toEqual({
      index: 0,
      input: 'bad-link',
      status: 'failed',
      error: '无法从URL中提取有效视频ID',
    });
    expect(extractAudioFromVideo).not.toHaveBeenCalled();
  });

  it('processes batch sequentially with partial failures', async () => {
    vi.mocked(downloadDouyinVideo)
      .mockResolvedValueOnce(mockVideo)
      .mockRejectedValueOnce(new Error('解析失败'));

    const response = await processBatch(
      ['https://v.douyin.com/ok/', 'bad-link'],
      0,
    );

    expect(response.total).toBe(2);
    expect(response.success).toBe(1);
    expect(response.failed).toBe(1);
    expect(response.results[0].status).toBe('success');
    expect(response.results[1].status).toBe('failed');
    expect(response.results[1].error).toBe('解析失败');
  });

  it('still cleans up temp dir when ASR fails', async () => {
    registerAsrProvider(
      createMockAsrProvider({
        transcribe: vi.fn().mockRejectedValue(new Error('ASR 服务不可用')),
      }),
    );
    resetAsrProviderCacheForTests();

    const result = await processSingleLink('https://v.douyin.com/asr-fail/', 0);

    expect(result.status).toBe('failed');
    expect(result.error).toBe('ASR 服务不可用');
    expect(cleanupDouyinTemp).toHaveBeenCalledWith(mockVideo.tempDir);
  });
});
