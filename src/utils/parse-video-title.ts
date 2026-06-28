/**
 * 解析 Douyin 视频 desc：
 * - 提取 #标签（含 # 号，至空格或下一个 # 为止）
 * - 剩余文本按首个空格拆为 title / description
 */
export interface ParsedVideoTitle {
  rawTitle: string;
  title: string;
  description: string;
  tags: string[];
}

/** Extract `#`-led tokens until the next `#` (tags include `#`). */
export function extractHashtags(rawTitle: string): string[] {
  const tags: string[] = [];
  let index = 0;

  while (index < rawTitle.length) {
    if (rawTitle[index] !== '#') {
      index++;
      continue;
    }

    const start = index;
    index++;
    while (index < rawTitle.length && rawTitle[index] !== '#') {
      index++;
    }

    tags.push(rawTitle.slice(start, index).trimEnd());
  }

  return tags;
}

/**
 * Parse Douyin video desc/title:
 * - Extract `#tag` tokens (including `#`) until space or next `#`
 * - Remaining text: first segment before space → title, rest → description
 */
export function parseVideoTitle(rawTitle: string): ParsedVideoTitle {
  const tags = extractHashtags(rawTitle);

  let remainder = rawTitle;
  for (const tag of tags) {
    remainder = remainder.replace(tag, '');
  }
  remainder = remainder.replace(/\s+/g, ' ').trim();

  if (!remainder) {
    return {
      rawTitle,
      title: '',
      description: '',
      tags,
    };
  }

  const firstSpace = remainder.indexOf(' ');
  if (firstSpace === -1) {
    return {
      rawTitle,
      title: remainder,
      description: '',
      tags,
    };
  }

  return {
    rawTitle,
    title: remainder.slice(0, firstSpace).trim(),
    description: remainder.slice(firstSpace + 1).trim(),
    tags,
  };
}
