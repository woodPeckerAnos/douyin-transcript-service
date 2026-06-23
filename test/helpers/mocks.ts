import { vi } from 'vitest';
import {
  buildResponse,
  type AsrProvider,
  type AsrTranscribeRequest,
} from '../../src/services/asr/types.js';

export const MOCK_VIDEO_ID = '7600361826030865707';
export const MOCK_TITLE = '测试视频标题';
export const MOCK_TRANSCRIPT = '这是识别出的完整文案内容。';

export function createMockDownloadedVideo(overrides?: Partial<{
  videoId: string;
  title: string;
  tempDir: string;
  videoFile: string;
}>) {
  return {
    videoId: MOCK_VIDEO_ID,
    title: MOCK_TITLE,
    downloadUrl: 'https://example.com/video.mp4',
    shareUrl: `https://v.douyin.com/abc/`,
    tempDir: overrides?.tempDir ?? '/tmp/douyin-test/video',
    videoFile: overrides?.videoFile ?? '/tmp/douyin-test/video/video.mp4',
    ...overrides,
  };
}

export function createMockAsrProvider(
  overrides?: Partial<AsrProvider>,
): AsrProvider {
  return {
    id: 'local',
    name: 'Mock ASR',
    capabilities: {
      requiresPublicUrl: false,
      supportsLocalFile: true,
    },
    transcribe: vi.fn(async (request: AsrTranscribeRequest) =>
      buildResponse('local', MOCK_TRANSCRIPT, {
        segments: [{ text: MOCK_TRANSCRIPT, beginTimeMs: 0, endTimeMs: 3000 }],
        meta: { language: request.language },
      }),
    ),
    ...overrides,
  };
}

export function createCloudAsrProvider(): AsrProvider {
  return createMockAsrProvider({
    id: 'aliyun',
    name: 'Mock Cloud ASR',
    capabilities: {
      requiresPublicUrl: true,
      supportsLocalFile: false,
    },
    transcribe: vi.fn(async (request: AsrTranscribeRequest) => {
      if (!request.fileLink) {
        throw new Error('[aliyun] 需要 fileLink');
      }
      return buildResponse('aliyun', MOCK_TRANSCRIPT, {
        meta: { taskId: 'task-mock-001' },
      });
    }),
  });
}

export function buildDouyinRouterHtml(desc: string, playUrl: string): string {
  const routerData = {
    loaderData: {
      'video_(id)/page': {
        videoInfoRes: {
          item_list: [
            {
              desc,
              video: {
                play_addr: {
                  url_list: [playUrl],
                },
              },
            },
          ],
        },
      },
    },
  };
  return `<html><script>window._ROUTER_DATA = ${JSON.stringify(routerData)}</script></html>`;
}
