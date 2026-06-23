/**
 * Alibaba Cloud Intelligent Speech Interaction — file transcription ASR provider.
 */
import { getConfig } from '../../../config.js';
import { sleep } from '../../../utils/link.js';
import {
  AliyunNlsFiletransClient,
  resolveIsiTaskOutcome,
} from '../aliyun-nls/index.js';
import {
  buildResponse,
  type AsrProvider,
  type AsrTranscribeRequest,
  type AsrTranscribeResponse,
} from '../types.js';

function createNlsClient(): AliyunNlsFiletransClient {
  const config = getConfig();
  if (!config.ALIYUN_AK_ID || !config.ALIYUN_AK_SECRET || !config.NLS_APP_KEY) {
    throw new Error('[aliyun] 缺少 ALIYUN_AK_ID、ALIYUN_AK_SECRET 或 NLS_APP_KEY');
  }

  return new AliyunNlsFiletransClient({
    accessKeyId: config.ALIYUN_AK_ID,
    accessKeySecret: config.ALIYUN_AK_SECRET,
    endpoint: config.NLS_ENDPOINT,
  });
}

async function transcribeWithAliyun(
  request: AsrTranscribeRequest,
): Promise<AsrTranscribeResponse> {
  const fileLink = request.fileLink;
  if (!fileLink) {
    throw new Error('[aliyun] 需要可公开访问的音频 URL（fileLink）');
  }

  const config = getConfig();
  const client = createNlsClient();

  const submitResponse = await client.submitTask({
    appKey: config.NLS_APP_KEY!,
    fileLink,
  });

  const taskId = submitResponse.TaskId;
  if (!taskId) {
    throw new Error('提交录音文件识别任务失败：未返回 TaskId');
  }

  const deadline = Date.now() + config.ASR_MAX_WAIT_MS;

  while (Date.now() < deadline) {
    await sleep(config.ASR_POLL_INTERVAL_MS);

    const taskResult = await client.getTaskResult(taskId);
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
