/**
 * Alibaba Cloud ISI (智能语音交互) — 录音文件识别 OpenAPI 客户端。
 * @see https://help.aliyun.com/zh/isi/developer-reference/api-reference
 */
import RPCClient from '@alicloud/pop-core';
import type {
  AliyunNlsClientConfig,
  IsiTaskResult,
  SubmitFileTranscriptionTaskInput,
  SubmitTaskResponse,
} from './types.js';

const DEFAULT_API_VERSION = '2018-08-17';
const DEFAULT_TASK_VERSION = '4.0';

export class AliyunNlsFiletransClient {
  private readonly rpc: RPCClient;

  constructor(config: AliyunNlsClientConfig) {
    this.rpc = new RPCClient({
      accessKeyId: config.accessKeyId,
      accessKeySecret: config.accessKeySecret,
      endpoint: config.endpoint,
      apiVersion: config.apiVersion ?? DEFAULT_API_VERSION,
    });
  }

  /** Submit a file transcription task (SubmitTask). */
  submitTask(input: SubmitFileTranscriptionTaskInput): Promise<SubmitTaskResponse> {
    const taskPayload = {
      appkey: input.appKey,
      file_link: input.fileLink,
      version: input.version ?? DEFAULT_TASK_VERSION,
      enable_sample_rate_adaptive: input.enableSampleRateAdaptive ?? true,
    };

    return this.rpc.request<SubmitTaskResponse>(
      'SubmitTask',
      { Task: JSON.stringify(taskPayload) },
      { method: 'POST' },
    );
  }

  /** Poll task status and result (GetTaskResult). */
  getTaskResult(taskId: string): Promise<IsiTaskResult> {
    return this.rpc.request<IsiTaskResult>('GetTaskResult', { TaskId: taskId });
  }
}
