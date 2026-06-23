import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { resetConfigCacheForTests } from '../../src/config.js';
import {
  registerAsrProvider,
  resetAsrProviderCacheForTests,
} from '../../src/services/asr/index.js';
import {
  createBatchRuntime,
  processBatch,
  processSingleLink,
} from '../../src/services/batch-processor.js';
import { resetTranscriptStorageConfigForTests } from '../../src/services/transcript-storage/config.js';
import { resetTranscriptStorageForTests } from '../../src/services/transcript-storage/index.js';
import { resetTranscriptValidationConfigForTests } from '../../src/services/transcript-validation/config.js';
import { resetTranscriptValidatorForTests } from '../../src/services/transcript-validation/index.js';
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
  resolveVideoIdFromInput: vi.fn(),
}));

vi.mock('../../src/services/audio.js', () => ({
  extractAudioFromVideo: vi.fn(),
}));

vi.mock('../../src/services/storage/index.js', () => ({
  uploadFile: vi.fn(),
  deleteFile: vi.fn(),
}));

import { downloadDouyinVideo, cleanupDouyinTemp, resolveVideoIdFromInput } from '../../src/services/douyin.js';
import { extractAudioFromVideo } from '../../src/services/audio.js';
import { uploadFile, deleteFile } from '../../src/services/storage/index.js';

function resetTranscriptModulesForTests(): void {
  resetTranscriptStorageConfigForTests();
  resetTranscriptStorageForTests();
  resetTranscriptValidationConfigForTests();
  resetTranscriptValidatorForTests();
}

describe('batch-processor full pipeline', () => {
  const mockVideo = createMockDownloadedVideo();
  const audioFile = '/tmp/douyin-test/video/audio.wav';

  beforeEach(async () => {
    resetConfigCacheForTests();
    resetAsrProviderCacheForTests();
    resetTranscriptModulesForTests();
    vi.clearAllMocks();

    process.env.ASR_PROVIDER = 'local';
    process.env.LOCAL_ASR_ENDPOINT = 'http://127.0.0.1:8080/transcribe';
    process.env.REQUEST_DELAY_MS = '0';
    process.env.TRANSCRIPT_STORAGE_ENABLED = 'false';
    process.env.TRANSCRIPT_VALIDATION_SKIP_RECOGNIZED = 'false';

    vi.mocked(downloadDouyinVideo).mockResolvedValue(mockVideo);
    vi.mocked(extractAudioFromVideo).mockResolvedValue(audioFile);
    vi.mocked(cleanupDouyinTemp).mockResolvedValue(undefined);
    vi.mocked(resolveVideoIdFromInput).mockResolvedValue(MOCK_VIDEO_ID);

    registerAsrProvider(createMockAsrProvider());
  });

  afterEach(() => {
    vi.restoreAllMocks();
    resetTranscriptModulesForTests();
  });

  it('runs single-link success flow: download → audio → ASR → cleanup', async () => {
    const runtime = await createBatchRuntime();
    const result = await processSingleLink('https://v.douyin.com/test/', 0, runtime);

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
      rawTitle: MOCK_TITLE,
      title: MOCK_TITLE,
      description: '',
      tags: [],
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

    const runtime = await createBatchRuntime();
    const result = await processSingleLink('https://v.douyin.com/cloud/', 0, runtime);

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

    const runtime = await createBatchRuntime();
    const result = await processSingleLink('bad-link', 0, runtime);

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
    expect(response.skipped).toBe(0);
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

    const runtime = await createBatchRuntime();
    const result = await processSingleLink('https://v.douyin.com/asr-fail/', 0, runtime);

    expect(result.status).toBe('failed');
    expect(result.error).toBe('ASR 服务不可用');
    expect(cleanupDouyinTemp).toHaveBeenCalledWith(mockVideo.tempDir);
  });

  it('saves successful results through storage module when enabled', async () => {
    const outputDir = await fs.mkdtemp(path.join(os.tmpdir(), 'batch-output-'));
    process.env.TRANSCRIPT_STORAGE_ENABLED = 'true';
    process.env.TRANSCRIPT_STORAGE_DIR = outputDir;
    process.env.TRANSCRIPT_VALIDATION_SKIP_RECOGNIZED = 'false';
    resetTranscriptModulesForTests();

    const response = await processBatch(['https://v.douyin.com/save/'], 0);

    expect(response.success).toBe(1);
    expect(response.taskDir).toMatch(new RegExp(`^${outputDir.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/`));
    expect(response.results[0].outputPath).toMatch(/7600361826030865707\.json$/);

    const saved = JSON.parse(
      await fs.readFile(response.results[0].outputPath!, 'utf8'),
    ) as { videoId: string; title: string; tags: string[] };
    expect(saved.videoId).toBe(MOCK_VIDEO_ID);
    expect(saved.title).toBe(MOCK_TITLE);

    await fs.rm(outputDir, { recursive: true, force: true });
  });

  it('skips ASR when validation module reports already recognized', async () => {
    const outputDir = await fs.mkdtemp(path.join(os.tmpdir(), 'batch-skip-'));
    const taskDir = path.join(outputDir, '2026-06-23_18-00-00');
    await fs.mkdir(taskDir, { recursive: true });

    const record = {
      videoId: MOCK_VIDEO_ID,
      input: 'https://v.douyin.com/cached/',
      rawTitle: MOCK_TITLE,
      title: MOCK_TITLE,
      description: '',
      tags: [],
      text: '缓存文案',
      recognizedAt: '2026-06-23T10:00:00.000Z',
    };
    const filePath = path.join(taskDir, `${MOCK_VIDEO_ID}.json`);
    await fs.writeFile(filePath, `${JSON.stringify(record, null, 2)}\n`, 'utf8');
    await fs.writeFile(
      path.join(outputDir, 'recognition-index.json'),
      `${JSON.stringify({
        version: 1,
        entries: {
          [MOCK_VIDEO_ID]: {
            videoId: MOCK_VIDEO_ID,
            filePath,
            recognizedAt: record.recognizedAt,
          },
        },
      }, null, 2)}\n`,
      'utf8',
    );

    process.env.TRANSCRIPT_STORAGE_ENABLED = 'false';
    process.env.TRANSCRIPT_STORAGE_DIR = outputDir;
    process.env.TRANSCRIPT_VALIDATION_SKIP_RECOGNIZED = 'true';
    process.env.TRANSCRIPT_VALIDATION_REGISTRY_DIR = outputDir;
    resetTranscriptModulesForTests();

    const response = await processBatch(['https://v.douyin.com/cached/'], 0);

    expect(response.skipped).toBe(1);
    expect(response.results[0]).toMatchObject({
      status: 'skipped',
      videoId: MOCK_VIDEO_ID,
      text: '缓存文案',
      fromCache: true,
      outputPath: filePath,
    });
    expect(downloadDouyinVideo).not.toHaveBeenCalled();

    await fs.rm(outputDir, { recursive: true, force: true });
  });
});
