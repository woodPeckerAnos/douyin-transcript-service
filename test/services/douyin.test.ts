import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import axios from 'axios';
import { resetConfigCacheForTests } from '../../src/config.js';
import { parseDouyinShareLink } from '../../src/services/douyin.js';
import {
  MOCK_VIDEO_ID,
  buildDouyinRouterHtml,
} from '../helpers/mocks.js';

vi.mock('axios', async (importOriginal) => {
  const actual = await importOriginal<typeof import('axios')>();
  return {
    default: {
      ...actual.default,
      get: vi.fn(),
      isAxiosError: actual.default.isAxiosError,
    },
  };
});

describe('douyin link parsing', () => {
  beforeEach(() => {
    vi.mocked(axios.get).mockReset();
    resetConfigCacheForTests();
    process.env.ASR_PROVIDER = 'local';
    process.env.LOCAL_ASR_ENDPOINT = 'http://127.0.0.1:8080/transcribe';
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('parses direct video URL without redirect', async () => {
    const html = buildDouyinRouterHtml(
      '测试描述文案',
      '//v26.douyinvod.com/playwm/abc',
    );

    vi.mocked(axios.get).mockResolvedValueOnce({ data: html });

    const info = await parseDouyinShareLink(
      `https://www.douyin.com/video/${MOCK_VIDEO_ID}`,
    );

    expect(info.videoId).toBe(MOCK_VIDEO_ID);
    expect(info.title).toBe('测试描述文案');
    expect(info.downloadUrl).toBe('https://v26.douyinvod.com/play/abc');
    expect(axios.get).toHaveBeenCalledWith(
      `https://www.iesdouyin.com/share/video/${MOCK_VIDEO_ID}`,
      expect.objectContaining({ responseType: 'text' }),
    );
  });

  it('follows short-link redirect then fetches video info', async () => {
    const shortUrl = 'https://v.douyin.com/short/';
    const html = buildDouyinRouterHtml('短链视频', 'https://cdn.example.com/playwm/v');

    vi.mocked(axios.get)
      .mockRejectedValueOnce(
      Object.assign(new Error('redirect'), {
        isAxiosError: true,
        response: {
          status: 302,
          headers: { location: `https://www.douyin.com/video/${MOCK_VIDEO_ID}` },
        },
      }),
    )
      .mockResolvedValueOnce({ data: html });

    const info = await parseDouyinShareLink(
      `6.44 复制打开抖音 https://v.douyin.com/short/ 更多`,
    );

    expect(axios.get).toHaveBeenNthCalledWith(
      1,
      shortUrl,
      expect.objectContaining({ maxRedirects: 0 }),
    );
    expect(info.videoId).toBe(MOCK_VIDEO_ID);
    expect(info.title).toBe('短链视频');
    expect(info.shareUrl).toBe(shortUrl);
  });

  it('throws when video id cannot be extracted', async () => {
    vi.mocked(axios.get).mockRejectedValueOnce(
      Object.assign(new Error('redirect'), {
        isAxiosError: true,
        response: {
          status: 302,
          headers: { location: 'https://www.douyin.com/invalid' },
        },
      }),
    );

    await expect(parseDouyinShareLink('https://v.douyin.com/bad/')).rejects.toThrow(
      '无法从URL中提取有效视频ID',
    );
  });

  it('throws when HTML lacks router data', async () => {
    vi.mocked(axios.get).mockResolvedValueOnce({ data: '<html></html>' });

    await expect(
      parseDouyinShareLink(`https://www.douyin.com/video/${MOCK_VIDEO_ID}`),
    ).rejects.toThrow('从HTML中解析视频信息失败');
  });
});
