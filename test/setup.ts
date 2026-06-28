import { afterEach, vi } from 'vitest';
import { resetLoggersForTests } from '../src/logging/index.js';
import { resetTranscriptStorageConfigForTests } from '../src/services/transcript-storage/config.js';
import { resetTranscriptStorageForTests } from '../src/services/transcript-storage/index.js';
import { resetTranscriptValidationConfigForTests } from '../src/services/transcript-validation/config.js';
import { resetTranscriptValidatorForTests } from '../src/services/transcript-validation/index.js';

/**
 * Shared test environment defaults.
 * Real cloud credentials are not required — tests use mocks.
 */
process.env.ASR_PROVIDER ??= 'local';
process.env.LOCAL_ASR_ENDPOINT ??= 'http://127.0.0.1:9999/transcribe';
process.env.REQUEST_DELAY_MS ??= '0';
process.env.TEMP_DIR ??= './test-temp';
process.env.TRANSCRIPT_STORAGE_ENABLED ??= 'false';
process.env.TRANSCRIPT_VALIDATION_SKIP_RECOGNIZED ??= 'false';
process.env.LOG_LEVEL ??= 'fatal';
process.env.LOG_FORMAT ??= 'json';
process.env.SERVICE_NAME ??= 'douyin-transcript-test';

afterEach(() => {
  resetLoggersForTests();
  resetTranscriptStorageConfigForTests();
  resetTranscriptStorageForTests();
  resetTranscriptValidationConfigForTests();
  resetTranscriptValidatorForTests();
});

// Strip empty optional vars from project .env so unit tests stay isolated.
for (const [key, value] of Object.entries(process.env)) {
  if (value === '') {
    delete process.env[key];
  }
}

vi.mock('ali-oss', () => {
  class MockOss {
    async put() {
      return {};
    }
    async delete() {
      return {};
    }
    generateObjectUrl(objectKey: string) {
      return `https://mock-oss.example.com/${objectKey}`;
    }
  }
  return { default: MockOss };
});
