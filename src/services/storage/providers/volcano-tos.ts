/**
 * Volcano Engine TOS — placeholder for future implementation.
 * @see https://www.volcengine.com/docs/6349/74841
 */
import { getConfig } from '../../../config.js';
import {
  buildUploadResponse,
  type StorageProvider,
  type StorageUploadRequest,
  type StorageUploadResponse,
} from '../types.js';

async function uploadToVolcanoTos(
  request: StorageUploadRequest,
): Promise<StorageUploadResponse> {
  const config = getConfig();
  const {
    VOLCANO_TOS_BUCKET,
    VOLCANO_TOS_REGION,
    VOLCANO_TOS_ENDPOINT,
    VOLCANO_TOS_PREFIX,
  } = config;

  if (!VOLCANO_TOS_BUCKET || !VOLCANO_TOS_REGION || !VOLCANO_TOS_ENDPOINT) {
    throw new Error(
      '[volcano-tos] 请配置 VOLCANO_TOS_BUCKET、VOLCANO_TOS_REGION、VOLCANO_TOS_ENDPOINT',
    );
  }

  // TODO: Integrate Volcano Engine TOS SDK when needed.
  void request;
  void VOLCANO_TOS_PREFIX;

  throw new Error('[volcano-tos] 尚未实现，请使用 aliyun-oss 或后续接入 TOS SDK');
}

async function deleteFromVolcanoTos(_objectKey: string): Promise<void> {
  throw new Error('[volcano-tos] 尚未实现');
}

export const volcanoTosStorageProvider: StorageProvider = {
  id: 'volcano-tos',
  name: '火山引擎 TOS',
  upload: uploadToVolcanoTos,
  delete: deleteFromVolcanoTos,
};
