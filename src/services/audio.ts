/**
 * FFmpeg 从视频提取 16kHz 单声道 PCM WAV，满足阿里云/火山 ASR 输入格式要求。
 */
import ffmpeg from 'fluent-ffmpeg';
import fs from 'node:fs/promises';
import { audioPath } from '../utils/temp.js';

export async function extractAudioFromVideo(
  videoFile: string,
  outputDir: string,
): Promise<string> {
  const output = audioPath(outputDir);

  await new Promise<void>((resolve, reject) => {
    ffmpeg(videoFile)
      .noVideo()
      .audioChannels(1)
      .audioFrequency(16_000)
      .audioCodec('pcm_s16le')
      .format('wav')
      .on('end', () => resolve())
      .on('error', (err) => reject(new Error(`FFmpeg 音频提取失败: ${err.message}`)))
      .save(output);
  });

  const stat = await fs.stat(output);
  if (stat.size === 0) {
    throw new Error('提取的音频文件为空');
  }

  return output;
}
