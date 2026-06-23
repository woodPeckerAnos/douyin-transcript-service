import { describe, expect, it } from 'vitest';
import { parseVideoTitle } from '../../src/utils/parse-video-title.js';

describe('parseVideoTitle', () => {
  it('extracts hashtags and splits title/description', () => {
    const raw =
      '水晶知识海蓝宝的产地，分类，怎么看好坏 怎么看海蓝宝的好坏，品质，海蓝宝的颜色分类# 水晶 # 海蓝宝 # 海蓝宝石 # 水晶手串diy # 水晶手串定制';

    expect(parseVideoTitle(raw)).toEqual({
      rawTitle: raw,
      title: '水晶知识海蓝宝的产地，分类，怎么看好坏',
      description: '怎么看海蓝宝的好坏，品质，海蓝宝的颜色分类',
      tags: ['# 水晶', '# 海蓝宝', '# 海蓝宝石', '# 水晶手串diy', '# 水晶手串定制'],
    });
  });

  it('handles titles without hashtags', () => {
    expect(parseVideoTitle('测试视频标题')).toEqual({
      rawTitle: '测试视频标题',
      title: '测试视频标题',
      description: '',
      tags: [],
    });
  });

  it('handles only hashtags', () => {
    expect(parseVideoTitle('#水晶 #海蓝宝')).toEqual({
      rawTitle: '#水晶 #海蓝宝',
      title: '',
      description: '',
      tags: ['#水晶', '#海蓝宝'],
    });
  });
});
