import { vi } from 'vitest';

/**
 * Shared test environment defaults.
 * Real cloud credentials are not required — tests use mocks.
 */
process.env.ASR_PROVIDER ??= 'local';
process.env.LOCAL_ASR_ENDPOINT ??= 'http://127.0.0.1:9999/transcribe';
process.env.REQUEST_DELAY_MS ??= '0';
process.env.TEMP_DIR ??= './test-temp';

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
