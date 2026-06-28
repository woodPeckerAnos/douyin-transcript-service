/**
 * 识别结果持久化。职责单一：只负责读写 TranscriptRecord。
 *
 * 后端选择（按优先级）：
 * - 配置了 DATABASE_URL → PostgreSQL（DbTranscriptStorage）
 * - 否则 → 本地 JSON 文件（TRANSCRIPT_STORAGE_ENABLED 控制是否写入）
 *
 * load() 在存储未启用时仍可用，供校验模块跳过已识别视频时读取历史记录。
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { isDatabaseEnabled } from '../../db/pool.js';
import { formatTaskTime } from '../../utils/task-time.js';
import { getTranscriptStorageConfig } from './config.js';
import { DbTranscriptStorage } from './db-storage.js';
import type {
  TranscriptRecord,
  TranscriptStorage,
  TranscriptStorageBatch,
} from './types.js';

class FileTranscriptStorageBatch implements TranscriptStorageBatch {
  constructor(
    readonly rootDir: string,
    readonly taskDir: string,
  ) {}

  async save(record: TranscriptRecord): Promise<string> {
    const filePath = path.join(this.taskDir, `${record.videoId}.json`);
    await fs.mkdir(this.taskDir, { recursive: true });
    await fs.writeFile(filePath, `${JSON.stringify(record, null, 2)}\n`, 'utf8');
    return filePath;
  }
}

class FileTranscriptStorage implements TranscriptStorage {
  readonly enabled: boolean;
  readonly rootDir: string;

  constructor(config: { enabled: boolean; rootDir: string }) {
    this.enabled = config.enabled;
    this.rootDir = config.rootDir;
  }

  async beginBatch(startedAt = new Date()): Promise<TranscriptStorageBatch> {
    if (!this.enabled) {
      throw new Error('[transcript-storage] 存储未启用');
    }

    const taskDir = path.join(this.rootDir, formatTaskTime(startedAt));
    await fs.mkdir(taskDir, { recursive: true });
    return new FileTranscriptStorageBatch(this.rootDir, taskDir);
  }

  async load(filePath: string): Promise<TranscriptRecord> {
    const raw = await fs.readFile(filePath, 'utf8');
    return JSON.parse(raw) as TranscriptRecord;
  }
}

let cachedStorage: TranscriptStorage | null = null;

export function getTranscriptStorage(): TranscriptStorage {
  if (cachedStorage) {
    return cachedStorage;
  }

  const config = getTranscriptStorageConfig();
  if (isDatabaseEnabled()) {
    cachedStorage = new DbTranscriptStorage();
    return cachedStorage;
  }

  cachedStorage = new FileTranscriptStorage({
    enabled: config.TRANSCRIPT_STORAGE_ENABLED,
    rootDir: config.TRANSCRIPT_STORAGE_DIR,
  });

  return cachedStorage;
}

/** Clear cached storage instance — for unit tests only. */
export function resetTranscriptStorageForTests(): void {
  cachedStorage = null;
}

export type { TranscriptRecord, TranscriptStorage, TranscriptStorageBatch } from './types.js';
