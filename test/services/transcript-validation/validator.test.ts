import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  getTranscriptValidator,
  resetTranscriptValidatorForTests,
} from '../../../src/services/transcript-validation/index.js';
import { resetTranscriptValidationConfigForTests } from '../../../src/services/transcript-validation/config.js';

describe('transcript-validation', () => {
  let tempDir: string;

  afterEach(async () => {
    resetTranscriptValidationConfigForTests();
    resetTranscriptValidatorForTests();
    if (tempDir) {
      await fs.rm(tempDir, { recursive: true, force: true });
    }
  });

  it('returns proceed when skip is disabled', async () => {
    process.env.TRANSCRIPT_VALIDATION_SKIP_RECOGNIZED = 'false';
    const validator = getTranscriptValidator();

    await expect(validator.evaluate('123')).resolves.toEqual({ action: 'proceed' });
  });

  it('returns skip when videoId is already recognized', async () => {
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'validation-'));
    process.env.TRANSCRIPT_VALIDATION_SKIP_RECOGNIZED = 'true';
    process.env.TRANSCRIPT_VALIDATION_REGISTRY_DIR = tempDir;

    const validator = getTranscriptValidator();
    await validator.markRecognized('7542389610870082859', `${tempDir}/7542389610870082859.json`);

    await expect(validator.evaluate('7542389610870082859')).resolves.toEqual({
      action: 'skip',
      reason: 'already_recognized',
      filePath: `${tempDir}/7542389610870082859.json`,
    });
  });
});
