/**
 * 结构化日志（projects-log）。API 与 Worker 使用不同 SERVICE_NAME 便于 Loki 区分。
 * HTTP 请求日志见 logging/http-middleware.ts。
 */
import { createLoggerFromEnv, type Logger } from 'projects-log';

export const LOG_SERVICE = {
  API: 'douyin-transcript-api',
  WORKER: 'douyin-transcript-worker',
} as const;

const loggers = new Map<string, Logger>();

export function getLogger(
  service: string = LOG_SERVICE.API,
): Logger {
  let logger = loggers.get(service);
  if (!logger) {
    logger = createLoggerFromEnv(service);
    loggers.set(service, logger);
  }
  return logger;
}

/** Clear cached loggers — for unit tests only. */
export function resetLoggersForTests(): void {
  loggers.clear();
}
