import { extractAudioFromVideo } from './audio.js';
import { transcribe, getAsrProvider } from './asr/index.js';
import {
  cleanupDouyinTemp,
  downloadDouyinVideo,
} from './douyin.js';
import { uploadFile, deleteFile } from './storage/index.js';
import { getConfig } from '../config.js';
import { sleep } from '../utils/link.js';
import type { AsrTranscribeResponse } from './asr/types.js';

export type BatchItemStatus = 'success' | 'failed';

export interface BatchItemResult {
  index: number;
  input: string;
  status: BatchItemStatus;
  videoId?: string;
  title?: string;
  text?: string;
  asr?: Pick<AsrTranscribeResponse, 'provider' | 'segments' | 'meta'>;
  error?: string;
}

export interface BatchResponse {
  total: number;
  success: number;
  failed: number;
  results: BatchItemResult[];
}

async function runAsr(audioFile: string, videoId: string): Promise<AsrTranscribeResponse> {
  const provider = getAsrProvider();
  let storedObjectKey: string | undefined;

  try {
    if (provider.capabilities.requiresPublicUrl) {
      const upload = await uploadFile(audioFile, videoId);
      storedObjectKey = upload.objectKey;
      return await transcribe({ fileLink: upload.fileLink });
    }

    return await transcribe({ localFilePath: audioFile });
  } finally {
    if (storedObjectKey) {
      try {
        await deleteFile(storedObjectKey);
      } catch {
        // Best-effort cleanup.
      }
    }
  }
}

export async function processSingleLink(
  input: string,
  index: number,
): Promise<BatchItemResult> {
  let tempDir: string | undefined;

  try {
    const video = await downloadDouyinVideo(input);
    tempDir = video.tempDir;

    const audioFile = await extractAudioFromVideo(video.videoFile, video.tempDir);
    const asrResult = await runAsr(audioFile, video.videoId);

    return {
      index,
      input,
      status: 'success',
      videoId: video.videoId,
      title: video.title,
      text: asrResult.text,
      asr: {
        provider: asrResult.provider,
        segments: asrResult.segments,
        meta: asrResult.meta,
      },
    };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : '未知错误';
    return {
      index,
      input,
      status: 'failed',
      error: message,
    };
  } finally {
    if (tempDir) {
      try {
        await cleanupDouyinTemp(tempDir);
      } catch {
        // Best-effort cleanup.
      }
    }
  }
}

export async function processBatch(
  links: string[],
  delayMs?: number,
): Promise<BatchResponse> {
  const config = getConfig();
  const interval = delayMs ?? config.REQUEST_DELAY_MS;
  const results: BatchItemResult[] = [];

  for (let i = 0; i < links.length; i++) {
    if (i > 0 && interval > 0) {
      await sleep(interval);
    }
    const result = await processSingleLink(links[i], i);
    results.push(result);
  }

  const success = results.filter((r) => r.status === 'success').length;

  return {
    total: links.length,
    success,
    failed: links.length - success,
    results,
  };
}
