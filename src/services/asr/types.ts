/** Supported ASR backend identifiers. */
export type AsrProviderId = 'aliyun' | 'volcano' | 'local';

/** How an ASR provider accepts audio input. */
export interface AsrProviderCapabilities {
  /** Requires a publicly reachable HTTP(S) URL (e.g. OSS link). */
  requiresPublicUrl: boolean;
  /** Can transcribe from a local filesystem path. */
  supportsLocalFile: boolean;
}

/** A timed transcript segment. */
export interface AsrSegment {
  text: string;
  beginTimeMs?: number;
  endTimeMs?: number;
}

/** Normalized ASR response — all providers map into this shape. */
export interface AsrTranscribeResponse {
  provider: AsrProviderId;
  /** Full transcript text (segments joined). */
  text: string;
  segments?: AsrSegment[];
  meta?: {
    taskId?: string;
    durationMs?: number;
    language?: string;
  };
  /** Provider-specific payload for debugging or advanced use. */
  raw?: unknown;
}

/** Unified ASR request — providers use the fields they support. */
export interface AsrTranscribeRequest {
  /** Public HTTP(S) URL of the audio file. */
  fileLink?: string;
  /** Local path to the audio file. */
  localFilePath?: string;
  language?: string;
}

export interface AsrProvider {
  readonly id: AsrProviderId;
  readonly name: string;
  readonly capabilities: AsrProviderCapabilities;
  transcribe(request: AsrTranscribeRequest): Promise<AsrTranscribeResponse>;
}

export function buildResponse(
  provider: AsrProviderId,
  text: string,
  options?: {
    segments?: AsrSegment[];
    meta?: AsrTranscribeResponse['meta'];
    raw?: unknown;
  },
): AsrTranscribeResponse {
  return {
    provider,
    text,
    segments: options?.segments,
    meta: options?.meta,
    raw: options?.raw,
  };
}

export function assertRequestCapability(
  provider: AsrProvider,
  request: AsrTranscribeRequest,
): void {
  if (request.fileLink) {
    return;
  }
  if (request.localFilePath && provider.capabilities.supportsLocalFile) {
    return;
  }
  if (provider.capabilities.requiresPublicUrl) {
    throw new Error(
      `[${provider.id}] 需要可公开访问的音频 URL（fileLink），请先上传至 OSS`,
    );
  }
  throw new Error(
    `[${provider.id}] 请求缺少有效输入：需要 fileLink 或 localFilePath`,
  );
}
