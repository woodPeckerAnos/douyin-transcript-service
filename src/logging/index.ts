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
