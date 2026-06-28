/**
 * 自研阿里云 NLS 录音文件识别客户端（替代 aliyun-nls-filetrans）。
 * 提交任务 → 轮询结果 → task-outcome 解析 SUCCESS / 无有效片段等状态。
 */
export { AliyunNlsFiletransClient } from './client.js';
export { mapIsiResult, resolveIsiTaskOutcome } from './task-outcome.js';
export type {
  AliyunNlsClientConfig,
  IsiTaskResult,
  SubmitFileTranscriptionTaskInput,
  SubmitTaskResponse,
} from './types.js';
