/**
 * 将 Douyin 原始 desc 与 ASR 结果组装为可持久化的 TranscriptRecord。
 * 标题解析规则见 utils/parse-video-title.ts。
 */
import type { AsrTranscribeResponse } from './asr/types.js';
import type { TranscriptRecord } from './transcript-storage/types.js';
import { parseVideoTitle } from '../utils/parse-video-title.js';

export function buildTranscriptRecord(
  input: string,
  video: { videoId: string; title: string; shareUrl?: string },
  asrResult: AsrTranscribeResponse,
): TranscriptRecord {
  const parsed = parseVideoTitle(video.title);

  return {
    videoId: video.videoId,
    input,
    rawTitle: parsed.rawTitle,
    title: parsed.title,
    description: parsed.description,
    tags: parsed.tags,
    text: asrResult.text,
    shareUrl: video.shareUrl,
    recognizedAt: new Date().toISOString(),
    asr: {
      provider: asrResult.provider,
      segments: asrResult.segments,
      meta: asrResult.meta,
    },
  };
}
