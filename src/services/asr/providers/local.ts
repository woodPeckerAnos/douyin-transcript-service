/**
 * Local ASR model service — calls a self-hosted HTTP endpoint (e.g. Whisper, FunASR).
 *
 * Expected endpoint contract (POST JSON):
 *   Request:  { "file_path"?: string, "audio_url"?: string, "language"?: string }
 *   Response: { "text": string, "segments"?: [{ "text", "begin_time_ms", "end_time_ms" }] }
 */
import axios from 'axios';
import { getConfig } from '../../../config.js';
import {
  assertRequestCapability,
  buildResponse,
  type AsrProvider,
  type AsrSegment,
  type AsrTranscribeRequest,
  type AsrTranscribeResponse,
} from '../types.js';

interface LocalAsrSegment {
  text?: string;
  begin_time_ms?: number;
  end_time_ms?: number;
}

interface LocalAsrPayload {
  text?: string;
  segments?: LocalAsrSegment[];
}

async function transcribeWithLocal(
  request: AsrTranscribeRequest,
): Promise<AsrTranscribeResponse> {
  assertRequestCapability(localAsrProvider, request);

  const config = getConfig();
  const endpoint = config.LOCAL_ASR_ENDPOINT;

  if (!endpoint) {
    throw new Error('[local] 请配置 LOCAL_ASR_ENDPOINT（本地语音识别服务地址）');
  }

  const body: Record<string, string> = {};
  if (request.localFilePath) {
    body.file_path = request.localFilePath;
  }
  if (request.fileLink) {
    body.audio_url = request.fileLink;
  }
  if (request.language) {
    body.language = request.language;
  }

  const response = await axios.post<LocalAsrPayload>(endpoint, body, {
    timeout: config.ASR_MAX_WAIT_MS,
    validateStatus: () => true,
  });

  if (response.status >= 400) {
    throw new Error(
      `[local] ASR 请求失败 (${response.status}): ${JSON.stringify(response.data)}`,
    );
  }

  const data = response.data;
  const segments: AsrSegment[] =
    data.segments?.map((s) => ({
      text: s.text ?? '',
      beginTimeMs: s.begin_time_ms,
      endTimeMs: s.end_time_ms,
    })) ?? [];

  const text =
    data.text ?? (segments.length ? segments.map((s) => s.text).join('') : '');

  return buildResponse('local', text, {
    segments: segments.length ? segments : undefined,
    meta: { language: request.language },
    raw: data,
  });
}

export const localAsrProvider: AsrProvider = {
  id: 'local',
  name: '本地语音识别服务',
  capabilities: {
    requiresPublicUrl: false,
    supportsLocalFile: true,
  },
  transcribe: transcribeWithLocal,
};
