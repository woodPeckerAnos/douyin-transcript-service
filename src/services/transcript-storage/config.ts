/** 转写结果本地/DB 存储模块的 env（TRANSCRIPT_STORAGE_*） */
import { z } from 'zod';
import dotenv from 'dotenv';

dotenv.config();

function emptyToUndefined(value: unknown): unknown {
  if (typeof value === 'string' && value.trim() === '') {
    return undefined;
  }
  return value;
}

const storageConfigSchema = z.object({
  TRANSCRIPT_STORAGE_ENABLED: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
  TRANSCRIPT_STORAGE_DIR: z.string().default('./output'),
});

export type TranscriptStorageConfig = z.infer<typeof storageConfigSchema>;

let cachedConfig: TranscriptStorageConfig | null = null;

export function getTranscriptStorageConfig(): TranscriptStorageConfig {
  if (cachedConfig) {
    return cachedConfig;
  }

  const parsed = storageConfigSchema.safeParse(process.env);
  if (!parsed.success) {
    const message = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid transcript storage config: ${message}`);
  }

  cachedConfig = parsed.data;
  return cachedConfig;
}

/** Clear cached config — for unit tests only. */
export function resetTranscriptStorageConfigForTests(): void {
  cachedConfig = null;
}
