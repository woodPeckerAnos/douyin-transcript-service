import { describe, expect, it } from 'vitest';
import {
  extractUrlFromShareText,
  sleep,
} from '../../src/utils/link.js';

describe('extractUrlFromShareText', () => {
  it('extracts URL from plain share link', () => {
    expect(extractUrlFromShareText('https://v.douyin.com/abc123/')).toBe(
      'https://v.douyin.com/abc123/',
    );
  });

  it('extracts URL from full Douyin share copy text', () => {
    const text =
      '6.44 复制打开抖音，看看【测试】 https://v.douyin.com/xyz789/ 更多内容';
    expect(extractUrlFromShareText(text)).toBe('https://v.douyin.com/xyz789/');
  });

  it('extracts URL when trailing text is separated by whitespace', () => {
    expect(
      extractUrlFromShareText('分享 https://v.douyin.com/abc/ 快来看看'),
    ).toBe('https://v.douyin.com/abc/');
  });

  it('returns trimmed input when no URL found', () => {
    expect(extractUrlFromShareText('  not-a-url  ')).toBe('not-a-url');
  });
});

describe('sleep', () => {
  it('resolves after the given delay', async () => {
    const start = Date.now();
    await sleep(50);
    expect(Date.now() - start).toBeGreaterThanOrEqual(40);
  });
});
