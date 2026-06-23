import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetConfigCacheForTests } from '../../../src/config.js';
import {
  getStorageProvider,
  listStorageProviders,
  registerStorageProvider,
  resetStorageProviderCacheForTests,
  uploadFile,
} from '../../../src/services/storage/index.js';
import { aliyunOssStorageProvider } from '../../../src/services/storage/providers/aliyun-oss.js';
import { buildUploadResponse, type StorageProvider } from '../../../src/services/storage/types.js';

describe('storage registry', () => {
  beforeEach(() => {
    resetConfigCacheForTests();
    resetStorageProviderCacheForTests();
    registerStorageProvider(aliyunOssStorageProvider);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('lists built-in storage providers', () => {
    const providers = listStorageProviders();
    expect(providers.map((p) => p.id).sort()).toEqual([
      'aliyun-oss',
      'custom',
      'volcano-tos',
    ]);
  });

  it('resolves provider from STORAGE_PROVIDER config', () => {
    process.env.ASR_PROVIDER = 'local';
    process.env.LOCAL_ASR_ENDPOINT = 'http://127.0.0.1:8080/transcribe';
    process.env.STORAGE_PROVIDER = 'aliyun-oss';
    resetConfigCacheForTests();

    expect(getStorageProvider().id).toBe('aliyun-oss');
  });

  it('delegates uploadFile to registered provider', async () => {
    const mockProvider: StorageProvider = {
      id: 'custom',
      name: 'Mock Storage',
      upload: vi.fn().mockResolvedValue(
        buildUploadResponse('custom', 'ns/audio.wav', 'https://cdn.example.com/a.wav'),
      ),
      delete: vi.fn(),
    };
    registerStorageProvider(mockProvider);

    const result = await uploadFile('/tmp/audio.wav', 'video-123', 'custom');

    expect(mockProvider.upload).toHaveBeenCalledWith({
      localFilePath: '/tmp/audio.wav',
      namespace: 'video-123',
    });
    expect(result.fileLink).toBe('https://cdn.example.com/a.wav');
  });

  it('throws for unknown storage provider id', () => {
    expect(() => getStorageProvider('unknown' as 'custom')).toThrow(
      '未知的存储提供商',
    );
  });
});
