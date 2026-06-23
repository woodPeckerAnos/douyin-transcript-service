import OSS from 'ali-oss';
import path from 'node:path';
import { getConfig } from '../../../config.js';
import {
  buildUploadResponse,
  type StorageProvider,
  type StorageUploadRequest,
  type StorageUploadResponse,
} from '../types.js';

let ossClient: OSS | null = null;

function getOssClient(): OSS {
  if (ossClient) {
    return ossClient;
  }

  const config = getConfig();
  if (
    !config.OSS_REGION ||
    !config.OSS_BUCKET ||
    !config.ALIYUN_AK_ID ||
    !config.ALIYUN_AK_SECRET
  ) {
    throw new Error(
      '[aliyun-oss] 配置不完整，请设置 OSS_REGION、OSS_BUCKET、ALIYUN_AK_ID、ALIYUN_AK_SECRET',
    );
  }

  ossClient = new OSS({
    region: config.OSS_REGION,
    accessKeyId: config.ALIYUN_AK_ID,
    accessKeySecret: config.ALIYUN_AK_SECRET,
    bucket: config.OSS_BUCKET,
  });

  return ossClient;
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
  const client = getOssClient();
  const objectKey = buildObjectKey(request);

  await client.put(objectKey, request.localFilePath);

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
  const client = getOssClient();
  await client.delete(objectKey);
}

export const aliyunOssStorageProvider: StorageProvider = {
  id: 'aliyun-oss',
  name: '阿里云 OSS',
  upload: uploadToAliyunOss,
  delete: deleteFromAliyunOss,
};
