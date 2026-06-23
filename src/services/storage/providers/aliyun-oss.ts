import OSS from 'ali-oss';
import path from 'node:path';
import type { AppConfig } from '../../../config.js';
import { getConfig } from '../../../config.js';
import {
  buildUploadResponse,
  type StorageProvider,
  type StorageUploadRequest,
  type StorageUploadResponse,
} from '../types.js';

let ossClient: OSS | null = null;
let ossClientKey = '';

/** Parse OSS redirect errors that include the correct endpoint. */
export function extractOssRedirectEndpoint(error: unknown): string | undefined {
  const message = error instanceof Error ? error.message : String(error);
  const xmlMatch = message.match(/<Endpoint>([^<]+)<\/Endpoint>/i);
  if (xmlMatch?.[1]) {
    return xmlMatch[1].trim();
  }

  const textMatch = message.match(
    /(?:send all future requests to this endpoint\.?\s*)([a-z0-9.-]+\.aliyuncs\.com)/i,
  );
  return textMatch?.[1]?.trim();
}

function normalizeOssEndpoint(endpoint: string): string {
  return endpoint.replace(/^https?:\/\//, '').replace(/\/$/, '');
}

function buildOssClientKey(config: AppConfig, endpointOverride?: string): string {
  return [
    config.OSS_REGION ?? '',
    endpointOverride ?? config.OSS_ENDPOINT ?? '',
    config.OSS_BUCKET ?? '',
    config.ALIYUN_AK_ID ?? '',
  ].join('|');
}

function createOssClient(config: AppConfig, endpointOverride?: string): OSS {
  if (
    !config.OSS_BUCKET ||
    !config.ALIYUN_AK_ID ||
    !config.ALIYUN_AK_SECRET
  ) {
    throw new Error(
      '[aliyun-oss] 配置不完整，请设置 OSS_REGION、OSS_BUCKET、ALIYUN_AK_ID、ALIYUN_AK_SECRET',
    );
  }

  const options: OSS.Options = {
    accessKeyId: config.ALIYUN_AK_ID,
    accessKeySecret: config.ALIYUN_AK_SECRET,
    bucket: config.OSS_BUCKET,
    secure: true,
  };

  const endpoint = endpointOverride ?? config.OSS_ENDPOINT;
  if (endpoint) {
    options.endpoint = normalizeOssEndpoint(endpoint);
  } else if (config.OSS_REGION) {
    options.region = config.OSS_REGION;
  } else {
    throw new Error('[aliyun-oss] 请设置 OSS_REGION 或 OSS_ENDPOINT');
  }

  return new OSS(options);
}

function getOssClient(endpointOverride?: string): OSS {
  const config = getConfig();
  const key = buildOssClientKey(config, endpointOverride);

  if (!ossClient || ossClientKey !== key) {
    ossClient = createOssClient(config, endpointOverride);
    ossClientKey = key;
  }

  return ossClient;
}

/** Clear cached OSS client — for tests and endpoint auto-correction. */
export function resetOssClientCache(): void {
  ossClient = null;
  ossClientKey = '';
}

async function withOssEndpointRetry<T>(
  operation: (client: OSS) => Promise<T>,
): Promise<T> {
  const client = getOssClient();

  try {
    return await operation(client);
  } catch (error) {
    const redirectEndpoint = extractOssRedirectEndpoint(error);
    if (!redirectEndpoint) {
      throw error;
    }

    resetOssClientCache();
    const retryClient = getOssClient(redirectEndpoint);
    return operation(retryClient);
  }
}

function buildObjectKey(request: StorageUploadRequest): string {
  const config = getConfig();
  const prefix = config.OSS_PREFIX.replace(/\/?$/, '/');
  const fileName =
    request.fileName ?? path.basename(request.localFilePath);
  return `${prefix}${request.namespace}/${fileName}`;
}

async function uploadToAliyunOss(
  request: StorageUploadRequest,
): Promise<StorageUploadResponse> {
  const config = getConfig();
  const objectKey = buildObjectKey(request);

  await withOssEndpointRetry((client) =>
    client.put(objectKey, request.localFilePath),
  );

  const client = getOssClient();
  let fileLink = client.signatureUrl(objectKey, { expires: 7200 });
  if (fileLink.startsWith('http://')) {
    fileLink = `https://${fileLink.slice('http://'.length)}`;
  }

  return buildUploadResponse(
    'aliyun-oss',
    objectKey,
    fileLink,
    {
      bucket: config.OSS_BUCKET,
      region: config.OSS_REGION,
    },
  );
}

async function deleteFromAliyunOss(objectKey: string): Promise<void> {
  await withOssEndpointRetry((client) => client.delete(objectKey));
}

export const aliyunOssStorageProvider: StorageProvider = {
  id: 'aliyun-oss',
  name: '阿里云 OSS',
  upload: uploadToAliyunOss,
  delete: deleteFromAliyunOss,
};
