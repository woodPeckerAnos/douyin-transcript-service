import { describe, expect, it } from 'vitest';
import {
  assertRequestCapability,
  buildResponse,
  type AsrProvider,
} from '../../../src/services/asr/types.js';

const localProvider: AsrProvider = {
  id: 'local',
  name: 'Local',
  capabilities: { requiresPublicUrl: false, supportsLocalFile: true },
  transcribe: async () => buildResponse('local', ''),
};

const cloudProvider: AsrProvider = {
  id: 'aliyun',
  name: 'Cloud',
  capabilities: { requiresPublicUrl: true, supportsLocalFile: false },
  transcribe: async () => buildResponse('aliyun', ''),
};

describe('buildResponse', () => {
  it('builds normalized ASR response with segments and meta', () => {
    const response = buildResponse('local', '你好世界', {
      segments: [{ text: '你好', beginTimeMs: 0, endTimeMs: 500 }],
      meta: { language: 'zh-CN' },
      raw: { ok: true },
    });

    expect(response).toEqual({
      provider: 'local',
      text: '你好世界',
      segments: [{ text: '你好', beginTimeMs: 0, endTimeMs: 500 }],
      meta: { language: 'zh-CN' },
      raw: { ok: true },
    });
  });
});

describe('assertRequestCapability', () => {
  it('accepts fileLink for cloud provider', () => {
    expect(() =>
      assertRequestCapability(cloudProvider, {
        fileLink: 'https://oss.example.com/a.wav',
      }),
    ).not.toThrow();
  });

  it('accepts localFilePath for local provider', () => {
    expect(() =>
      assertRequestCapability(localProvider, {
        localFilePath: '/tmp/a.wav',
      }),
    ).not.toThrow();
  });

  it('rejects missing input for cloud provider', () => {
    expect(() => assertRequestCapability(cloudProvider, {})).toThrow(
      '需要可公开访问的音频 URL',
    );
  });

  it('rejects local path for cloud-only provider', () => {
    expect(() =>
      assertRequestCapability(cloudProvider, { localFilePath: '/tmp/a.wav' }),
    ).toThrow('需要可公开访问的音频 URL');
  });
});
