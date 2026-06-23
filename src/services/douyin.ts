/**
 * Douyin link parsing adapted from n8n-nodes-douyin-transcript (MIT).
 * @see https://github.com/yl2014/n8n-nodes-douyin-transcript
 */
import axios from 'axios';
import fs from 'node:fs/promises';
import { createWriteStream } from 'node:fs';
import { pipeline } from 'node:stream/promises';
import { getConfig } from '../config.js';
import { extractUrlFromShareText } from '../utils/link.js';
import {
  audioPath,
  ensureTempDir,
  removeDir,
  videoPath,
} from '../utils/temp.js';

const MOBILE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) EdgiOS/121.0.2277.107 Version/17.0 Mobile/15E148 Safari/604.1';

export interface DouyinVideoInfo {
  videoId: string;
  title: string;
  downloadUrl: string;
  shareUrl: string;
}

export interface DownloadedDouyinVideo extends DouyinVideoInfo {
  tempDir: string;
  videoFile: string;
}

async function extractVideoId(shareTextOrUrl: string): Promise<string> {
  const shareUrl = extractUrlFromShareText(shareTextOrUrl);

  if (
    shareUrl.includes('douyin.com/video/') ||
    shareUrl.includes('iesdouyin.com/share/video/')
  ) {
    const videoIdMatch = shareUrl.match(/\/video\/(\d+)/);
    if (videoIdMatch?.[1]) {
      return videoIdMatch[1];
    }
  }

  let location: string | undefined;
  try {
    const response = await axios.get(shareUrl, {
      headers: { 'User-Agent': MOBILE_UA },
      maxRedirects: 0,
      validateStatus: (status) => status >= 200 && status < 400,
      timeout: 10_000,
    });
    location = response.headers.location as string | undefined;
  } catch (error) {
    if (axios.isAxiosError(error) && error.response) {
      location = error.response.headers.location as string | undefined;
    } else {
      throw error;
    }
  }

  const finalUrl = location ?? shareUrl;
  const videoId = finalUrl.split('?')[0].replace(/\/$/, '').split('/').pop();

  if (videoId && /^\d+$/.test(videoId) && videoId.length >= 10) {
    return videoId;
  }

  throw new Error('无法从URL中提取有效视频ID');
}

async function fetchVideoInfo(videoId: string): Promise<DouyinVideoInfo> {
  const response = await axios.get(
    `https://www.iesdouyin.com/share/video/${videoId}`,
    {
      headers: { 'User-Agent': MOBILE_UA },
      timeout: 15_000,
      responseType: 'text',
    },
  );

  const htmlContent = response.data as string;
  const pattern = /window\._ROUTER_DATA\s*=\s*(.*?)<\/script>/s;
  const match = htmlContent.match(pattern);

  if (!match?.[1]) {
    throw new Error('从HTML中解析视频信息失败');
  }

  let jsonData: Record<string, unknown>;
  try {
    jsonData = JSON.parse(match[1].trim()) as Record<string, unknown>;
  } catch {
    throw new Error('解析视频信息JSON失败');
  }

  const loaderData = jsonData.loaderData as Record<
    string,
    { videoInfoRes?: { item_list?: DouyinItem[] } }
  >;

  const videoPage = loaderData['video_(id)/page'];
  const notePage = loaderData['note_(id)/page'];
  const originalVideoInfo = videoPage?.videoInfoRes ?? notePage?.videoInfoRes;

  if (!originalVideoInfo?.item_list?.length) {
    throw new Error('未找到视频项目列表');
  }

  const data = originalVideoInfo.item_list[0];
  const playList = data.video?.play_addr?.url_list;

  if (!playList?.length) {
    throw new Error('未找到视频播放地址');
  }

  let downloadUrl = playList[0].replace('playwm', 'play');
  if (!downloadUrl.startsWith('http')) {
    downloadUrl = `https:${downloadUrl}`;
  }

  let title = data.desc?.trim() || `douyin_${videoId}`;
  title = title.replace(/[\\/:*?"<>|]/g, '_');

  return {
    videoId,
    title,
    downloadUrl,
    shareUrl: `https://www.douyin.com/video/${videoId}`,
  };
}

interface DouyinItem {
  desc?: string;
  video?: {
    play_addr?: {
      url_list?: string[];
    };
  };
}

export async function parseDouyinShareLink(
  shareTextOrUrl: string,
): Promise<DouyinVideoInfo> {
  const videoId = await extractVideoId(shareTextOrUrl);
  const info = await fetchVideoInfo(videoId);
  return { ...info, shareUrl: extractUrlFromShareText(shareTextOrUrl) };
}

export async function resolveVideoIdFromInput(
  shareTextOrUrl: string,
): Promise<string> {
  return extractVideoId(shareTextOrUrl);
}

export async function downloadDouyinVideo(
  shareTextOrUrl: string,
): Promise<DownloadedDouyinVideo> {
  const config = getConfig();
  const info = await parseDouyinShareLink(shareTextOrUrl);
  const tempDir = await ensureTempDir(info.videoId);
  const dest = videoPath(tempDir);

  const response = await axios.get(info.downloadUrl, {
    headers: { 'User-Agent': MOBILE_UA, Referer: 'https://www.douyin.com/' },
    responseType: 'stream',
    timeout: config.VIDEO_DOWNLOAD_TIMEOUT_MS,
  });

  await pipeline(response.data, createWriteStream(dest));

  const stat = await fs.stat(dest);
  if (stat.size === 0) {
    await removeDir(tempDir);
    throw new Error('下载的视频文件为空');
  }

  return {
    ...info,
    tempDir,
    videoFile: dest,
  };
}

export async function cleanupDouyinTemp(tempDir: string): Promise<void> {
  await removeDir(tempDir);
}

export { audioPath };
