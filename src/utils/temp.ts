import fs from 'node:fs/promises';
import path from 'node:path';
import { getConfig } from '../config.js';

export async function ensureTempDir(videoId: string): Promise<string> {
  const config = getConfig();
  const dir = path.join(config.TEMP_DIR, videoId);
  await fs.mkdir(dir, { recursive: true });
  return dir;
}

export async function removeDir(dir: string): Promise<void> {
  await fs.rm(dir, { recursive: true, force: true });
}

export function videoPath(dir: string): string {
  return path.join(dir, 'video.mp4');
}

export function audioPath(dir: string): string {
  return path.join(dir, 'audio.wav');
}
