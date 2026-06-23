/**
 * Volcano Engine (火山引擎) ASR provider — placeholder for future implementation.
 * @see https://www.volcengine.com/docs/6561/79824
 */
import axios from 'axios';
import { getConfig } from '../../../config.js';
import {
  assertRequestCapability,
  buildResponse,
  type AsrProvider,
  type AsrTranscribeRequest,
  type AsrTranscribeResponse,
} from '../types.js';

async function transcribeWithVolcano(
  request: AsrTranscribeRequest,
): Promise<AsrTranscribeResponse> {
  assertRequestCapability(volcanoAsrProvider, request);

  const config = getConfig();
  const { VOLCANO_ASR_APP_ID, VOLCANO_ASR_TOKEN, VOLCANO_ASR_ENDPOINT } =
    config;

  if (!VOLCANO_ASR_APP_ID || !VOLCANO_ASR_TOKEN || !VOLCANO_ASR_ENDPOINT) {
    throw new Error(
      '[volcano] 请配置 VOLCANO_ASR_APP_ID、VOLCANO_ASR_TOKEN、VOLCANO_ASR_ENDPOINT',
    );
  }

  const audioUrl = request.fileLink;
  if (!audioUrl) {
    throw new Error('[volcano] fileLink is required');
  }

  // TODO: Replace with actual Volcano Engine recording-file API when integrating.
  const response = await axios.post(
    VOLCANO_ASR_ENDPOINT,
    {
      app: { appid: VOLCANO_ASR_APP_ID, token: VOLCANO_ASR_TOKEN },
      audio: { url: audioUrl },
      language: request.language ?? 'zh-CN',
    },
    { timeout: config.ASR_MAX_WAIT_MS, validateStatus: () => true },
  );

  if (response.status >= 400) {
    throw new Error(
      `[volcano] ASR 请求失败 (${response.status}): ${JSON.stringify(response.data)}`,
    );
  }

  const data = response.data as Record<string, unknown>;
  const text =
    (data.text as string | undefined) ??
    (data.result as string | undefined) ??
    '';

  return buildResponse('volcano', text, {
    meta: { language: request.language },
    raw: data,
  });
}

export const volcanoAsrProvider: AsrProvider = {
  id: 'volcano',
  name: '火山引擎语音识别',
  capabilities: {
    requiresPublicUrl: true,
    supportsLocalFile: false,
  },
  transcribe: transcribeWithVolcano,
};
