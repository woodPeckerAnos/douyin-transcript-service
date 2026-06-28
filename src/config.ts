/**
 * 应用级配置（ASR、OSS、服务端口等）。
 *
 * 注意：以下模块各自读取独立 env，不在此文件中集中管理：
 * - transcript-storage/config.ts
 * - transcript-validation/config.ts
 * - queue/config.ts
 * - logging（projects-log 的 SERVICE_NAME / LOG_LEVEL 等）
 */
import { z } from 'zod';
import dotenv from 'dotenv';

dotenv.config();

type AsrProviderId = 'aliyun' | 'volcano' | 'local';
type StorageProviderId = 'aliyun-oss' | 'volcano-tos' | 'custom';

const asrProviderSchema = z.enum(['aliyun', 'volcano', 'local'] satisfies [AsrProviderId, ...AsrProviderId[]]);
const storageProviderSchema = z.enum(['aliyun-oss', 'volcano-tos', 'custom'] satisfies [
  StorageProviderId,
  ...StorageProviderId[],
]);

function asrNeedsPublicUrl(asrProvider: AsrProviderId): boolean {
  return asrProvider === 'aliyun' || asrProvider === 'volcano';
}

function emptyToUndefined(value: unknown): unknown {
  if (typeof value === 'string' && value.trim() === '') {
    return undefined;
  }
  return value;
}

const optionalString = z.preprocess(emptyToUndefined, z.string().optional());
const optionalUrl = z.preprocess(emptyToUndefined, z.string().url().optional());

const configSchema = z
  .object({
    ASR_PROVIDER: asrProviderSchema.default('aliyun'),
    STORAGE_PROVIDER: storageProviderSchema.default('aliyun-oss'),
    // Aliyun ISI + OSS
    ALIYUN_AK_ID: optionalString,
    ALIYUN_AK_SECRET: optionalString,
    NLS_APP_KEY: optionalString,
    NLS_ENDPOINT: z
      .string()
      .default('https://filetrans.cn-shanghai.aliyuncs.com'),
    OSS_REGION: optionalString,
    OSS_ENDPOINT: optionalString,
    OSS_BUCKET: optionalString,
    OSS_PREFIX: z.string().default('douyin-audio/'),
    // Volcano Engine ASR
    VOLCANO_ASR_APP_ID: optionalString,
    VOLCANO_ASR_TOKEN: optionalString,
    VOLCANO_ASR_ENDPOINT: optionalString,
    // Volcano Engine TOS
    VOLCANO_TOS_BUCKET: optionalString,
    VOLCANO_TOS_REGION: optionalString,
    VOLCANO_TOS_ENDPOINT: optionalString,
    VOLCANO_TOS_PREFIX: z.string().default('douyin-audio/'),
    // Custom storage
    CUSTOM_STORAGE_UPLOAD_ENDPOINT: optionalUrl,
    CUSTOM_STORAGE_DELETE_ENDPOINT: optionalUrl,
    // Local ASR service
    LOCAL_ASR_ENDPOINT: optionalUrl,
    PORT: z.coerce.number().int().positive().default(3000),
    TEMP_DIR: z.string().default('./temp'),
    REQUEST_DELAY_MS: z.coerce.number().int().nonnegative().default(1000),
    VIDEO_DOWNLOAD_TIMEOUT_MS: z.coerce.number().int().positive().default(120_000),
    ASR_POLL_INTERVAL_MS: z.coerce.number().int().positive().default(3000),
    ASR_MAX_WAIT_MS: z.coerce.number().int().positive().default(600_000),
  })
  .superRefine((data, ctx) => {
    const requireField = (field: keyof typeof data, message: string) => {
      if (!data[field]) {
        ctx.addIssue({ code: 'custom', path: [field], message });
      }
    };

    if (data.ASR_PROVIDER === 'aliyun') {
      requireField('ALIYUN_AK_ID', 'ASR_PROVIDER=aliyun 时需要 ALIYUN_AK_ID');
      requireField('ALIYUN_AK_SECRET', 'ASR_PROVIDER=aliyun 时需要 ALIYUN_AK_SECRET');
      requireField('NLS_APP_KEY', 'ASR_PROVIDER=aliyun 时需要 NLS_APP_KEY');
    }

    if (data.ASR_PROVIDER === 'volcano') {
      requireField('VOLCANO_ASR_APP_ID', 'ASR_PROVIDER=volcano 时需要 VOLCANO_ASR_APP_ID');
      requireField('VOLCANO_ASR_TOKEN', 'ASR_PROVIDER=volcano 时需要 VOLCANO_ASR_TOKEN');
      requireField(
        'VOLCANO_ASR_ENDPOINT',
        'ASR_PROVIDER=volcano 时需要 VOLCANO_ASR_ENDPOINT',
      );
    }

    if (data.ASR_PROVIDER === 'local') {
      requireField(
        'LOCAL_ASR_ENDPOINT',
        'ASR_PROVIDER=local 时需要 LOCAL_ASR_ENDPOINT',
      );
    }

    if (asrNeedsPublicUrl(data.ASR_PROVIDER)) {
      if (data.STORAGE_PROVIDER === 'aliyun-oss') {
        requireField('OSS_REGION', 'STORAGE_PROVIDER=aliyun-oss 时需要 OSS_REGION');
        requireField('OSS_BUCKET', 'STORAGE_PROVIDER=aliyun-oss 时需要 OSS_BUCKET');
        requireField('ALIYUN_AK_ID', 'STORAGE_PROVIDER=aliyun-oss 时需要 ALIYUN_AK_ID');
        requireField(
          'ALIYUN_AK_SECRET',
          'STORAGE_PROVIDER=aliyun-oss 时需要 ALIYUN_AK_SECRET',
        );
      }

      if (data.STORAGE_PROVIDER === 'volcano-tos') {
        requireField(
          'VOLCANO_TOS_BUCKET',
          'STORAGE_PROVIDER=volcano-tos 时需要 VOLCANO_TOS_BUCKET',
        );
        requireField(
          'VOLCANO_TOS_REGION',
          'STORAGE_PROVIDER=volcano-tos 时需要 VOLCANO_TOS_REGION',
        );
        requireField(
          'VOLCANO_TOS_ENDPOINT',
          'STORAGE_PROVIDER=volcano-tos 时需要 VOLCANO_TOS_ENDPOINT',
        );
      }

      if (data.STORAGE_PROVIDER === 'custom') {
        requireField(
          'CUSTOM_STORAGE_UPLOAD_ENDPOINT',
          'STORAGE_PROVIDER=custom 时需要 CUSTOM_STORAGE_UPLOAD_ENDPOINT',
        );
      }
    }
  });

export type AppConfig = z.infer<typeof configSchema>;

let cachedConfig: AppConfig | null = null;

export function getConfig(): AppConfig {
  if (cachedConfig) {
    return cachedConfig;
  }

  const parsed = configSchema.safeParse(process.env);
  if (!parsed.success) {
    const missing = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(
      `Missing or invalid environment variables: ${missing}. Copy .env.example to .env and fill in values.`,
    );
  }

  cachedConfig = parsed.data;
  return cachedConfig;
}

export function getPort(): number {
  return Number(process.env.PORT ?? 3000);
}

/** Clear cached config — for unit tests only. */
export function resetConfigCacheForTests(): void {
  cachedConfig = null;
}
