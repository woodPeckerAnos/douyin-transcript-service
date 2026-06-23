import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  getTranscriptStorage,
  resetTranscriptStorageForTests,
} from '../../../src/services/transcript-storage/index.js';
import { resetTranscriptStorageConfigForTests } from '../../../src/services/transcript-storage/config.js';

describe('transcript-storage', () => {
  let tempDir: string;

  afterEach(async () => {
    resetTranscriptStorageConfigForTests();
    resetTranscriptStorageForTests();
    if (tempDir) {
      await fs.rm(tempDir, { recursive: true, force: true });
    }
  });

  it('saves and loads records when enabled', async () => {
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'storage-'));
    process.env.TRANSCRIPT_STORAGE_ENABLED = 'true';
    process.env.TRANSCRIPT_STORAGE_DIR = tempDir;

    const storage = getTranscriptStorage();
    const batch = await storage.beginBatch();
    const record = {
      videoId: '7542389610870082859',
      input: 'https://v.douyin.com/test/',
      rawTitle: '标题',
      title: '标题',
      description: '',
      tags: [],
      text: '识别文本',
      recognizedAt: '2026-06-23T10:00:00.000Z',
    };

    const filePath = await batch.save(record);
    await expect(storage.load(filePath)).resolves.toEqual(record);
  });

  it('can load records even when saving is disabled', async () => {
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'storage-read-'));
    const filePath = path.join(tempDir, '1.json');
    const record = {
      videoId: '1',
      input: 'x',
      rawTitle: 't',
      title: 't',
      description: '',
      tags: [],
      text: 'text',
      recognizedAt: '2026-06-23T10:00:00.000Z',
    };

    await fs.writeFile(filePath, JSON.stringify(record), 'utf8');
    process.env.TRANSCRIPT_STORAGE_ENABLED = 'false';
    process.env.TRANSCRIPT_STORAGE_DIR = tempDir;

    const storage = getTranscriptStorage();
    await expect(storage.load(filePath)).resolves.toEqual(record);
    await expect(storage.beginBatch()).rejects.toThrow('存储未启用');
  });
});
