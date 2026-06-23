import { describe, expect, it } from 'vitest';
import { resolveIsiTaskOutcome } from '../../../src/services/asr/aliyun-nls/task-outcome.js';

describe('resolveIsiTaskOutcome', () => {
  it('treats RUNNING and QUEUEING as pending', () => {
    expect(resolveIsiTaskOutcome({ TaskId: '1', StatusText: 'RUNNING' })).toEqual({
      kind: 'pending',
    });
    expect(resolveIsiTaskOutcome({ TaskId: '1', StatusText: 'QUEUEING' })).toEqual({
      kind: 'pending',
    });
  });

  it('treats SUCCESS as success with parsed text', () => {
    const outcome = resolveIsiTaskOutcome({
      TaskId: '1',
      StatusText: 'SUCCESS',
      Result: JSON.stringify({
        Sentences: [{ Text: '你好', BeginTime: 0, EndTime: 1000 }],
      }),
    });

    expect(outcome).toEqual({
      kind: 'success',
      text: '你好',
      segments: [{ text: '你好', beginTimeMs: 0, endTimeMs: 1000 }],
    });
  });

  it('parses object Result payloads from pop-core json-bigint', () => {
    const outcome = resolveIsiTaskOutcome({
      TaskId: '1',
      StatusText: 'SUCCESS',
      Result: {
        Sentences: [{ Text: '对象结果', BeginTime: 10, EndTime: 20 }],
      },
    });

    expect(outcome).toEqual({
      kind: 'success',
      text: '对象结果',
      segments: [{ text: '对象结果', beginTimeMs: 10, endTimeMs: 20 }],
    });
  });

  it('treats SUCCESS_WITH_NO_VALID_FRAGMENT as success with empty text', () => {
    const outcome = resolveIsiTaskOutcome({
      TaskId: '1',
      StatusText: 'SUCCESS_WITH_NO_VALID_FRAGMENT',
    });

    expect(outcome).toEqual({
      kind: 'success',
      text: '',
      segments: [],
    });
  });

  it('treats FILE_DOWNLOAD_FAILED as failure', () => {
    const outcome = resolveIsiTaskOutcome({
      TaskId: '1',
      StatusText: 'FILE_DOWNLOAD_FAILED',
      Result: 'download error',
    });

    expect(outcome).toEqual({
      kind: 'failure',
      message: '录音文件识别失败 (FILE_DOWNLOAD_FAILED): download error',
    });
  });
});
