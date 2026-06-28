/**
 * 批量转写编排层：串联校验 → 下载 → FFmpeg → ASR → 存储。
 *
 * 流水线（单条链接）：
 *   1. validator.evaluate(videoId) — 已识别则跳过
 *   2. downloadDouyinVideo → extractAudioFromVideo → runAsr
 *   3. buildTranscriptRecord → storageBatch.save → validator.markRecognized
 *
 * 存储与校验模块职责分离，本文件只负责调用，不包含具体实现。
 */
import { extractAudioFromVideo } from './audio.js';
import { transcribe, getAsrProvider } from './asr/index.js';
import {
  cleanupDouyinTemp,
  downloadDouyinVideo,
  resolveVideoIdFromInput,
} from './douyin.js';
import { buildTranscriptRecord } from './transcript-record.js';
import {
  getTranscriptStorage,
  type TranscriptStorage,
  type TranscriptStorageBatch,
} from './transcript-storage/index.js';
import {
  getTranscriptValidator,
  type TranscriptValidator,
} from './transcript-validation/index.js';
import { uploadFile, deleteFile } from './storage/index.js';
import { getConfig } from '../config.js';
import { sleep } from '../utils/link.js';
import type { AsrTranscribeResponse } from './asr/types.js';
import type { TranscriptRecord } from './transcript-storage/types.js';

export type BatchItemStatus = 'success' | 'failed' | 'skipped';

export interface BatchItemResult {
  index: number;
  input: string;
  status: BatchItemStatus;
  videoId?: string;
  rawTitle?: string;
  title?: string;
  description?: string;
  tags?: string[];
  text?: string;
  outputPath?: string;
  fromCache?: boolean;
  asr?: Pick<AsrTranscribeResponse, 'provider' | 'segments' | 'meta'>;
  error?: string;
}

export interface BatchResponse {
  total: number;
  success: number;
  failed: number;
  skipped: number;
  outputDir?: string;
  taskDir?: string;
  results: BatchItemResult[];
}

export interface BatchRuntime {
  storage: TranscriptStorage;
  storageBatch: TranscriptStorageBatch | null;
  validator: TranscriptValidator;
}

function recordToBatchItem(
  index: number,
  input: string,
  record: TranscriptRecord,
  status: BatchItemStatus,
  extra?: Partial<BatchItemResult>,
): BatchItemResult {
  return {
    index,
    input,
    status,
    videoId: record.videoId,
    rawTitle: record.rawTitle,
    title: record.title,
    description: record.description,
    tags: record.tags,
    text: record.text,
    asr: record.asr,
    ...extra,
  };
}

async function runAsr(audioFile: string, videoId: string): Promise<AsrTranscribeResponse> {
  const provider = getAsrProvider();
  let storedObjectKey: string | undefined;

  // 云端 ASR 需公网 URL：上传 OSS 后立即识别，完成后删除临时对象。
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

async function evaluateTranscription(
  input: string,
  index: number,
  runtime: BatchRuntime,
): Promise<BatchItemResult | null> {
  let videoId: string;
  try {
    videoId = await resolveVideoIdFromInput(input);
  } catch {
    return null;
  }

  const decision = await runtime.validator.evaluate(videoId);
  if (decision.action === 'proceed') {
    return null;
  }

  const record = await runtime.storage.load(decision.filePath);
  return recordToBatchItem(index, input, record, 'skipped', {
    outputPath: decision.filePath,
    fromCache: true,
  });
}

export async function createBatchRuntime(): Promise<BatchRuntime> {
  const storage = getTranscriptStorage();
  const storageBatch = storage.enabled ? await storage.beginBatch() : null;

  return {
    storage,
    storageBatch,
    validator: getTranscriptValidator(),
  };
}

export async function processSingleLink(
  input: string,
  index: number,
  runtime: BatchRuntime,
): Promise<BatchItemResult> {
  const skipped = await evaluateTranscription(input, index, runtime);
  if (skipped) {
    return skipped;
  }

  let tempDir: string | undefined;

  try {
    const video = await downloadDouyinVideo(input);
    tempDir = video.tempDir;

    const audioFile = await extractAudioFromVideo(video.videoFile, video.tempDir);
    const asrResult = await runAsr(audioFile, video.videoId);
    const record = buildTranscriptRecord(input, video, asrResult);

    let outputPath: string | undefined;
    if (runtime.storageBatch) {
      outputPath = await runtime.storageBatch.save(record);
      await runtime.validator.markRecognized(record.videoId, outputPath);
    }

    return recordToBatchItem(index, input, record, 'success', { outputPath });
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
  const runtime = await createBatchRuntime();
  const results: BatchItemResult[] = [];

  for (let i = 0; i < links.length; i++) {
    if (i > 0 && interval > 0) {
      await sleep(interval);
    }
    const result = await processSingleLink(links[i], i, runtime);
    results.push(result);
  }

  const success = results.filter((r) => r.status === 'success').length;
  const skipped = results.filter((r) => r.status === 'skipped').length;

  return {
    total: links.length,
    success,
    failed: links.length - success - skipped,
    skipped,
    outputDir: runtime.storageBatch?.rootDir,
    taskDir: runtime.storageBatch?.taskDir,
    results,
  };
}
