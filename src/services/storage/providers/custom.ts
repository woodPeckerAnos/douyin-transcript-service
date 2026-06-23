/**
 * Custom HTTP storage — upload via a self-hosted endpoint.
 *
 * Expected contract (POST multipart):
 *   fields: file, namespace, file_name
 *   Response JSON: { "object_key": string, "file_link": string }
 */
import axios from 'axios';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { getConfig } from '../../../config.js';
import {
  buildUploadResponse,
  type StorageProvider,
  type StorageUploadRequest,
  type StorageUploadResponse,
} from '../types.js';

interface CustomStoragePayload {
  object_key?: string;
  file_link?: string;
}

async function uploadToCustom(
  request: StorageUploadRequest,
): Promise<StorageUploadResponse> {
  const config = getConfig();
  const endpoint = config.CUSTOM_STORAGE_UPLOAD_ENDPOINT;

  if (!endpoint) {
    throw new Error(
      '[custom] 请配置 CUSTOM_STORAGE_UPLOAD_ENDPOINT（自定义存储上传地址）',
    );
  }

  const fileName =
    request.fileName ?? path.basename(request.localFilePath);
  const buffer = await readFile(request.localFilePath);
  const form = new FormData();
  form.append('file', new Blob([buffer]), fileName);
  form.append('namespace', request.namespace);
  form.append('file_name', fileName);

  const response = await axios.post<CustomStoragePayload>(endpoint, form, {
    timeout: config.VIDEO_DOWNLOAD_TIMEOUT_MS,
    validateStatus: () => true,
  });

  if (response.status >= 400 || !response.data.file_link) {
    throw new Error(
      `[custom] 上传失败 (${response.status}): ${JSON.stringify(response.data)}`,
    );
  }

  return buildUploadResponse(
    'custom',
    response.data.object_key ?? `${request.namespace}/${fileName}`,
    response.data.file_link,
  );
}

async function deleteFromCustom(objectKey: string): Promise<void> {
  const config = getConfig();
  const endpoint = config.CUSTOM_STORAGE_DELETE_ENDPOINT;

  if (!endpoint) {
    return;
  }

  await axios.post(
    endpoint,
    { object_key: objectKey },
    { validateStatus: () => true },
  );
}

export const customStorageProvider: StorageProvider = {
  id: 'custom',
  name: '自定义 HTTP 存储',
  upload: uploadToCustom,
  delete: deleteFromCustom,
};
