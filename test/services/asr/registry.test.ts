import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import axios from 'axios';
import { resetConfigCacheForTests } from '../../../src/config.js';
import {
  getAsrProvider,
  listAsrProviders,
  registerAsrProvider,
  resetAsrProviderCacheForTests,
  transcribe,
} from '../../../src/services/asr/index.js';
import { buildResponse } from '../../../src/services/asr/types.js';
import { createMockAsrProvider } from '../../helpers/mocks.js';
import { localAsrProvider } from '../../../src/services/asr/providers/local.js';

vi.mock('axios', async (importOriginal) => {
  const actual = await importOriginal<typeof import('axios')>();
  return {
    default: {
      ...actual.default,
      post: vi.fn(),
      isAxiosError: actual.default.isAxiosError,
    },
  };
});

describe('ASR registry', () => {
  beforeEach(() => {
    resetConfigCacheForTests();
    resetAsrProviderCacheForTests();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('lists all built-in providers with capabilities', () => {
    const providers = listAsrProviders();
    expect(providers.map((p) => p.id).sort()).toEqual(['aliyun', 'local', 'volcano']);
    expect(providers.find((p) => p.id === 'local')?.capabilities.supportsLocalFile).toBe(
      true,
    );
    expect(providers.find((p) => p.id === 'aliyun')?.capabilities.requiresPublicUrl).toBe(
      true,
    );
  });

  it('resolves provider by explicit id', () => {
    expect(getAsrProvider('local').id).toBe('local');
    expect(getAsrProvider('aliyun').id).toBe('aliyun');
  });

  it('throws for unknown provider id', () => {
    expect(() => getAsrProvider('unknown' as 'local')).toThrow('未知的 ASR 提供商');
  });

  it('uses ASR_PROVIDER from config when id omitted', () => {
    process.env.ASR_PROVIDER = 'local';
    process.env.LOCAL_ASR_ENDPOINT = 'http://127.0.0.1:8080/transcribe';
    resetConfigCacheForTests();
    expect(getAsrProvider().id).toBe('local');
  });

  it('delegates transcribe to registered provider', async () => {
    const mockProvider = createMockAsrProvider();
    registerAsrProvider(mockProvider);

    const result = await transcribe(
      { localFilePath: '/tmp/audio.wav' },
      'local',
    );

    expect(mockProvider.transcribe).toHaveBeenCalledWith({
      localFilePath: '/tmp/audio.wav',
    });
    expect(result.text).toBe('这是识别出的完整文案内容。');
  });
});

describe('local ASR provider', () => {
  beforeEach(() => {
    resetConfigCacheForTests();
    registerAsrProvider(localAsrProvider);
    resetAsrProviderCacheForTests();
    vi.mocked(axios.post).mockReset();
    process.env.ASR_PROVIDER = 'local';
    process.env.LOCAL_ASR_ENDPOINT = 'http://127.0.0.1:8080/transcribe';
    process.env.ASR_MAX_WAIT_MS = '60000';
  });

  it('calls local endpoint with file_path and maps response', async () => {
    vi.mocked(axios.post).mockResolvedValue({
      status: 200,
      data: {
        text: '本地识别结果',
        segments: [{ text: '本地', begin_time_ms: 0, end_time_ms: 500 }],
      },
    });

    const provider = getAsrProvider('local');
    const result = await provider.transcribe({
      localFilePath: '/tmp/audio.wav',
      language: 'zh-CN',
    });

    expect(axios.post).toHaveBeenCalledWith(
      'http://127.0.0.1:8080/transcribe',
      {
        file_path: '/tmp/audio.wav',
        language: 'zh-CN',
      },
      expect.objectContaining({ timeout: 60000 }),
    );
    expect(result).toEqual(
      buildResponse('local', '本地识别结果', {
        segments: [{ text: '本地', beginTimeMs: 0, endTimeMs: 500 }],
        meta: { language: 'zh-CN' },
        raw: {
          text: '本地识别结果',
          segments: [{ text: '本地', begin_time_ms: 0, end_time_ms: 500 }],
        },
      }),
    );
  });

  it('throws when local endpoint returns error status', async () => {
    vi.mocked(axios.post).mockResolvedValue({
      status: 500,
      data: { error: 'model unavailable' },
    });

    await expect(
      getAsrProvider('local').transcribe({ localFilePath: '/tmp/a.wav' }),
    ).rejects.toThrow('[local] ASR 请求失败 (500)');
  });
});
