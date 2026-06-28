/** 识别去重与跳过逻辑的 env（TRANSCRIPT_VALIDATION_*） */
import { z } from 'zod';
import dotenv from 'dotenv';

dotenv.config();

function emptyToUndefined(value: unknown): unknown {
  if (typeof value === 'string' && value.trim() === '') {
    return undefined;
  }
  return value;
}

const validationConfigSchema = z.object({
  TRANSCRIPT_VALIDATION_SKIP_RECOGNIZED: z
    .enum(['true', 'false'])
    .default('true')
    .transform((value) => value === 'true'),
  TRANSCRIPT_VALIDATION_REGISTRY_DIR: z.string().default('./output'),
});

export type TranscriptValidationConfig = z.infer<typeof validationConfigSchema>;

let cachedConfig: TranscriptValidationConfig | null = null;

export function getTranscriptValidationConfig(): TranscriptValidationConfig {
  if (cachedConfig) {
    return cachedConfig;
  }

  const parsed = validationConfigSchema.safeParse(process.env);
  if (!parsed.success) {
    const message = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid transcript validation config: ${message}`);
  }

  cachedConfig = parsed.data;
  return cachedConfig;
}

/** Clear cached config — for unit tests only. */
export function resetTranscriptValidationConfigForTests(): void {
  cachedConfig = null;
}
