/** Task status returned by Alibaba Cloud ISI file transcription API. */
export interface IsiTaskResult {
  TaskId: string;
  StatusText: string;
  Result?: string | Record<string, unknown>;
  StatusCode?: number;
  RequestId?: string;
}

export interface SubmitTaskResponse {
  TaskId: string;
  StatusText?: string;
  StatusCode?: number;
  RequestId?: string;
}

export interface SubmitFileTranscriptionTaskInput {
  appKey: string;
  fileLink: string;
  version?: string;
  enableSampleRateAdaptive?: boolean;
}

export interface AliyunNlsClientConfig {
  accessKeyId: string;
  accessKeySecret: string;
  endpoint: string;
  apiVersion?: string;
}
