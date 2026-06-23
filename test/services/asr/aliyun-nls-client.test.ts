import { beforeEach, describe, expect, it, vi } from 'vitest';

const { requestMock, RPCClientMock } = vi.hoisted(() => {
  const requestMock = vi.fn();
  const RPCClientMock = vi.fn(function RPCClient(this: { request: typeof requestMock }) {
    this.request = requestMock;
  });
  return { requestMock, RPCClientMock };
});

vi.mock('@alicloud/pop-core', () => ({
  default: RPCClientMock,
}));

import { AliyunNlsFiletransClient } from '../../../src/services/asr/aliyun-nls/client.js';

describe('AliyunNlsFiletransClient', () => {
  beforeEach(() => {
    requestMock.mockReset();
    RPCClientMock.mockClear();
  });

  it('initializes RPC client with endpoint and credentials', () => {
    new AliyunNlsFiletransClient({
      accessKeyId: 'ak',
      accessKeySecret: 'sk',
      endpoint: 'https://filetrans.cn-shanghai.aliyuncs.com',
    });

    expect(RPCClientMock).toHaveBeenCalledWith({
      accessKeyId: 'ak',
      accessKeySecret: 'sk',
      endpoint: 'https://filetrans.cn-shanghai.aliyuncs.com',
      apiVersion: '2018-08-17',
    });
  });

  it('submits SubmitTask with serialized task payload', async () => {
    requestMock.mockResolvedValue({ TaskId: 'task-1' });

    const client = new AliyunNlsFiletransClient({
      accessKeyId: 'ak',
      accessKeySecret: 'sk',
      endpoint: 'https://filetrans.cn-shanghai.aliyuncs.com',
    });

    const response = await client.submitTask({
      appKey: 'app-key',
      fileLink: 'https://example.com/audio.wav',
    });

    expect(response).toEqual({ TaskId: 'task-1' });
    expect(requestMock).toHaveBeenCalledWith(
      'SubmitTask',
      {
        Task: JSON.stringify({
          appkey: 'app-key',
          file_link: 'https://example.com/audio.wav',
          version: '4.0',
          enable_sample_rate_adaptive: true,
        }),
      },
      { method: 'POST' },
    );
  });

  it('queries GetTaskResult by task id', async () => {
    requestMock.mockResolvedValue({
      TaskId: 'task-1',
      StatusText: 'SUCCESS',
      Result: '{"Sentences":[]}',
    });

    const client = new AliyunNlsFiletransClient({
      accessKeyId: 'ak',
      accessKeySecret: 'sk',
      endpoint: 'https://filetrans.cn-shanghai.aliyuncs.com',
    });

    const result = await client.getTaskResult('task-1');

    expect(result.StatusText).toBe('SUCCESS');
    expect(requestMock).toHaveBeenCalledWith('GetTaskResult', { TaskId: 'task-1' });
  });
});
