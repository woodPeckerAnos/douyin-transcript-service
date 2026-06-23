/**
 * Extract the first HTTP(S) URL from Douyin share text.
 */
export function extractUrlFromShareText(input: string): string {
  const trimmed = input.trim();
  const urlMatch = trimmed.match(/(https?:\/\/[^\s]+)/);
  if (urlMatch) {
    return urlMatch[1].replace(/[，。！？、]+$/, '');
  }
  return trimmed;
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
