/** Supported object-storage backend identifiers. */
export type StorageProviderId = 'aliyun-oss' | 'volcano-tos' | 'custom';

export interface StorageUploadRequest {
  /** Local path of the file to upload. */
  localFilePath: string;
  /** Logical namespace, e.g. video id. */
  namespace: string;
  /** Object file name; defaults to basename of localFilePath. */
  fileName?: string;
}

/** Normalized upload response — all providers map into this shape. */
export interface StorageUploadResponse {
  provider: StorageProviderId;
  objectKey: string;
  /** Public HTTP(S) URL for cloud services to fetch the file. */
  fileLink: string;
  meta?: {
    expiresAt?: string;
    bucket?: string;
    region?: string;
  };
}

export interface StorageProvider {
  readonly id: StorageProviderId;
  readonly name: string;
  upload(request: StorageUploadRequest): Promise<StorageUploadResponse>;
  delete(objectKey: string): Promise<void>;
}

export function buildUploadResponse(
  provider: StorageProviderId,
  objectKey: string,
  fileLink: string,
  meta?: StorageUploadResponse['meta'],
): StorageUploadResponse {
  return { provider, objectKey, fileLink, meta };
}
