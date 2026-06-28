/**
 * ASR 提供方注册表。根据 ASR_PROVIDER env 选择 aliyun / volcano / local。
 * requiresPublicUrl 为 true 时 batch-processor 会先上传 OSS 再提交识别。
 */
import { getConfig } from '../../config.js';
import { aliyunAsrProvider } from './providers/aliyun.js';
import { localAsrProvider } from './providers/local.js';
import { volcanoAsrProvider } from './providers/volcano.js';
import type {
  AsrProvider,
  AsrProviderId,
  AsrTranscribeRequest,
  AsrTranscribeResponse,
} from './types.js';

export type {
  AsrProvider,
  AsrProviderId,
  AsrSegment,
  AsrTranscribeRequest,
  AsrTranscribeResponse,
} from './types.js';

const providers: Record<AsrProviderId, AsrProvider> = {
  aliyun: aliyunAsrProvider,
  volcano: volcanoAsrProvider,
  local: localAsrProvider,
};

let cachedProvider: AsrProvider | null = null;

export function listAsrProviders(): Pick<AsrProvider, 'id' | 'name' | 'capabilities'>[] {
  return Object.values(providers).map(({ id, name, capabilities }) => ({
    id,
    name,
    capabilities,
  }));
}

export function getAsrProvider(providerId?: AsrProviderId): AsrProvider {
  if (providerId) {
    const provider = providers[providerId];
    if (!provider) {
      throw new Error(`未知的 ASR 提供商: ${providerId}`);
    }
    return provider;
  }

  if (cachedProvider) {
    return cachedProvider;
  }

  const config = getConfig();
  cachedProvider = getAsrProvider(config.ASR_PROVIDER);
  return cachedProvider;
}

export async function transcribe(
  request: AsrTranscribeRequest,
  providerId?: AsrProviderId,
): Promise<AsrTranscribeResponse> {
  const provider = getAsrProvider(providerId);
  return provider.transcribe(request);
}

/** Register or override a provider (useful for tests or plugins). */
export function registerAsrProvider(provider: AsrProvider): void {
  providers[provider.id] = provider;
  if (cachedProvider?.id === provider.id) {
    cachedProvider = provider;
  }
}

/** Clear cached provider selection — for unit tests only. */
export function resetAsrProviderCacheForTests(): void {
  cachedProvider = null;
}
