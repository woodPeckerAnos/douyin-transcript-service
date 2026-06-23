/**
 * Alibaba Cloud Intelligent Speech Interaction — file transcription.
 * @see https://help.aliyun.com/zh/isi/developer-reference/node-js-demo
 */
import { createRequire } from 'node:module';
import { getConfig } from '../../../config.js';
import { sleep } from '../../../utils/link.js';
import {
  buildResponse,
  type AsrProvider,
  type AsrSegment,
  type AsrTranscribeRequest,
  type AsrTranscribeResponse,
} from '../types.js';

const require = createRequire(import.meta.url);
// eslint-disable-next-line @typescript-eslint/no-require-imports
const Client = require('aliyun-nls-filetrans') as new (config: {
  accessKeyId: string;
  secretAccessKey: string;
  endpoint: string;
  apiVersion: string;
}) => IsiClient;

interface IsiClient {
  submitTask(
    params: { Task: string },
    options?: { method?: string },
  ): Promise<{ TaskId: string; StatusText?: string }>;
  getTaskResult(params: { TaskId: string }): Promise<IsiTaskResult>;
}

interface IsiTaskResult {
  TaskId: string;
  StatusText: 'RUNNING' | 'QUEUEING' | 'SUCCESS' | 'FAILED' | string;
  Result?: string;
  StatusCode?: number;
}

interface IsiSentence {
  Text?: string;
  BeginTime?: number;
  EndTime?: number;
}

interface IsiResultPayload {
  Sentences?: IsiSentence[];
}

function createIsiClient(): IsiClient {
  const config = getConfig();
  if (!config.ALIYUN_AK_ID || !config.ALIYUN_AK_SECRET || !config.NLS_APP_KEY) {
    throw new Error('[aliyun] 缺少 ALIYUN_AK_ID、ALIYUN_AK_SECRET 或 NLS_APP_KEY');
  }
  return new Client({
    accessKeyId: config.ALIYUN_AK_ID,
    secretAccessKey: config.ALIYUN_AK_SECRET,
    endpoint: config.NLS_ENDPOINT,
    apiVersion: '2018-08-17',
  });
}

const ISI_PENDING_STATUSES = new Set(['RUNNING', 'QUEUEING']);
const ISI_SUCCESS_STATUSES = new Set(['SUCCESS', 'SUCCESS_WITH_NO_VALID_FRAGMENT']);

export function resolveIsiTaskOutcome(taskResult: IsiTaskResult):
  | { kind: 'pending' }
  | { kind: 'success'; text: string; segments: AsrSegment[] }
  | { kind: 'failure'; message: string } {
  const status = taskResult.StatusText;

  if (ISI_PENDING_STATUSES.has(status)) {
    return { kind: 'pending' };
  }

  if (ISI_SUCCESS_STATUSES.has(status)) {
    const { text, segments } = mapIsiResult(taskResult);
    return { kind: 'success', text, segments };
  }

  return {
    kind: 'failure',
    message: `录音文件识别失败 (${status}): ${taskResult.Result ?? taskResult.StatusText}`,
  };
}

function mapIsiResult(result: IsiTaskResult): {
  text: string;
  segments: AsrSegment[];
} {
  if (!result.Result) {
    return { text: '', segments: [] };
  }

  try {
    const payload = JSON.parse(result.Result) as IsiResultPayload;
    if (payload.Sentences?.length) {
      const segments = payload.Sentences.map((s) => ({
        text: s.Text ?? '',
        beginTimeMs: s.BeginTime,
        endTimeMs: s.EndTime,
      }));
      return {
        text: segments.map((s) => s.text).join(''),
        segments,
      };
    }
    return { text: result.Result, segments: [] };
  } catch {
    return { text: result.Result, segments: [] };
  }
}

async function transcribeWithAliyun(
  request: AsrTranscribeRequest,
): Promise<AsrTranscribeResponse> {
  const fileLink = request.fileLink;
  if (!fileLink) {
    throw new Error('[aliyun] 需要可公开访问的音频 URL（fileLink）');
  }

  const config = getConfig();
  const client = createIsiClient();

  const submitResponse = await client.submitTask(
    {
      Task: JSON.stringify({
        appkey: config.NLS_APP_KEY,
        file_link: fileLink,
        version: '4.0',
        enable_sample_rate_adaptive: true,
      }),
    },
    { method: 'POST' },
  );

  const taskId = submitResponse.TaskId;
  if (!taskId) {
    throw new Error('提交录音文件识别任务失败：未返回 TaskId');
  }

  const deadline = Date.now() + config.ASR_MAX_WAIT_MS;

  while (Date.now() < deadline) {
    await sleep(config.ASR_POLL_INTERVAL_MS);

    const taskResult = await client.getTaskResult({ TaskId: taskId });
    const outcome = resolveIsiTaskOutcome(taskResult);

    if (outcome.kind === 'success') {
      return buildResponse('aliyun', outcome.text, {
        segments: outcome.segments,
        meta: { taskId, language: request.language },
        raw: taskResult,
      });
    }

    if (outcome.kind === 'failure') {
      throw new Error(outcome.message);
    }
  }

  throw new Error(`录音文件识别超时（>${config.ASR_MAX_WAIT_MS}ms）`);
}

export const aliyunAsrProvider: AsrProvider = {
  id: 'aliyun',
  name: '阿里云智能语音交互',
  capabilities: {
    requiresPublicUrl: true,
    supportsLocalFile: false,
  },
  transcribe: transcribeWithAliyun,
};
