/**
 * 对象存储提供方注册表。ASR 需公网 URL 时用于临时上传音频，识别完成后删除。
 */
import { getConfig } from '../../config.js';
import { aliyunOssStorageProvider } from './providers/aliyun-oss.js';
import { customStorageProvider } from './providers/custom.js';
import { volcanoTosStorageProvider } from './providers/volcano-tos.js';
import type {
  StorageProvider,
  StorageProviderId,
  StorageUploadRequest,
  StorageUploadResponse,
} from './types.js';

export type {
  StorageProvider,
  StorageProviderId,
  StorageUploadRequest,
  StorageUploadResponse,
} from './types.js';

const providers: Record<StorageProviderId, StorageProvider> = {
  'aliyun-oss': aliyunOssStorageProvider,
  'volcano-tos': volcanoTosStorageProvider,
  custom: customStorageProvider,
};

let cachedProvider: StorageProvider | null = null;

export function listStorageProviders(): Pick<StorageProvider, 'id' | 'name'>[] {
  return Object.values(providers).map(({ id, name }) => ({ id, name }));
}

export function getStorageProvider(
  providerId?: StorageProviderId,
): StorageProvider {
  if (providerId) {
    const provider = providers[providerId];
    if (!provider) {
      throw new Error(`未知的存储提供商: ${providerId}`);
    }
    return provider;
  }

  if (cachedProvider) {
    return cachedProvider;
  }

  const config = getConfig();
  cachedProvider = getStorageProvider(config.STORAGE_PROVIDER);
  return cachedProvider;
}

export async function uploadFile(
  localFilePath: string,
  namespace: string,
  providerId?: StorageProviderId,
): Promise<StorageUploadResponse> {
  const provider = getStorageProvider(providerId);
  return provider.upload({ localFilePath, namespace });
}

export async function deleteFile(
  objectKey: string,
  providerId?: StorageProviderId,
): Promise<void> {
  const provider = getStorageProvider(providerId);
  await provider.delete(objectKey);
}

/** Register or override a provider (useful for tests or plugins). */
export function registerStorageProvider(provider: StorageProvider): void {
  providers[provider.id] = provider;
  if (cachedProvider?.id === provider.id) {
    cachedProvider = provider;
  }
}

/** Clear cached provider selection — for unit tests only. */
export function resetStorageProviderCacheForTests(): void {
  cachedProvider = null;
}
