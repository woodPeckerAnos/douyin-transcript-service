import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { getConfig, resetConfigCacheForTests } from '../src/config.js';

const BASE_LOCAL_ENV = {
  ASR_PROVIDER: 'local',
  LOCAL_ASR_ENDPOINT: 'http://127.0.0.1:8080/transcribe',
};

const BASE_ALIYUN_ENV = {
  ASR_PROVIDER: 'aliyun',
  STORAGE_PROVIDER: 'aliyun-oss',
  ALIYUN_AK_ID: 'test-ak',
  ALIYUN_AK_SECRET: 'test-sk',
  NLS_APP_KEY: 'test-appkey',
  OSS_REGION: 'oss-cn-shanghai',
  OSS_BUCKET: 'test-bucket',
};

function applyEnv(vars: Record<string, string | undefined>): void {
  for (const [key, value] of Object.entries(vars)) {
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }
}

describe('config validation', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    resetConfigCacheForTests();
  });

  afterEach(() => {
    for (const key of Object.keys(process.env)) {
      if (!(key in originalEnv)) {
        delete process.env[key];
      }
    }
    Object.assign(process.env, originalEnv);
    resetConfigCacheForTests();
  });

  it('accepts valid local ASR configuration', () => {
    applyEnv({ ...BASE_LOCAL_ENV });
    const config = getConfig();
    expect(config.ASR_PROVIDER).toBe('local');
    expect(config.LOCAL_ASR_ENDPOINT).toBe('http://127.0.0.1:8080/transcribe');
  });

  it('accepts valid aliyun ASR configuration', () => {
    applyEnv({ ...BASE_ALIYUN_ENV });
    const config = getConfig();
    expect(config.ASR_PROVIDER).toBe('aliyun');
    expect(config.NLS_APP_KEY).toBe('test-appkey');
  });

  it('rejects aliyun config missing OSS_BUCKET', () => {
    applyEnv({ ...BASE_ALIYUN_ENV, OSS_BUCKET: undefined });
    expect(() => getConfig()).toThrow('STORAGE_PROVIDER=aliyun-oss 时需要 OSS_BUCKET');
  });

  it('rejects local config missing LOCAL_ASR_ENDPOINT', () => {
    applyEnv({ ...BASE_LOCAL_ENV, LOCAL_ASR_ENDPOINT: undefined });
    expect(() => getConfig()).toThrow('LOCAL_ASR_ENDPOINT');
  });

  it('rejects volcano config missing required fields', () => {
    applyEnv({
      ASR_PROVIDER: 'volcano',
      STORAGE_PROVIDER: 'aliyun-oss',
      VOLCANO_ASR_APP_ID: 'app',
      VOLCANO_ASR_TOKEN: 'token',
      VOLCANO_ASR_ENDPOINT: undefined,
      ALIYUN_AK_ID: 'ak',
      ALIYUN_AK_SECRET: 'sk',
      OSS_REGION: 'oss-cn-shanghai',
      OSS_BUCKET: 'bucket',
    });
    expect(() => getConfig()).toThrow('VOLCANO_ASR_ENDPOINT');
  });

  it('caches config after first successful parse', () => {
    applyEnv({ ...BASE_LOCAL_ENV });
    const first = getConfig();
    process.env.LOCAL_ASR_ENDPOINT = 'http://changed.example.com/transcribe';
    const second = getConfig();
    expect(second).toBe(first);
    expect(second.LOCAL_ASR_ENDPOINT).toBe('http://127.0.0.1:8080/transcribe');
  });
});
