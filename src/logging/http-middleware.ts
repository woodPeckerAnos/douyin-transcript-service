/**
 * HTTP 请求日志中间件：为每个请求分配 request_id，写入 projects-log 标准字段。
 * /health 使用 debug 级别，避免探活刷屏。
 */
import { randomUUID } from 'node:crypto';
import type { Context, Next } from 'koa';
import { getLogger, LOG_SERVICE } from './index.js';

const log = getLogger(LOG_SERVICE.API);

export async function httpLogMiddleware(ctx: Context, next: Next): Promise<void> {
  const startedAt = Date.now();
  const requestId = randomUUID();
  ctx.state.requestId = requestId;

  try {
    await next();
  } catch (error) {
    log.error('HTTP request failed', {
      request_id: requestId,
      error,
      http: {
        method: ctx.method,
        path: ctx.path,
        status: ctx.status || 500,
        duration_ms: Date.now() - startedAt,
      },
    });
    throw error;
  }

  const fields = {
    request_id: requestId,
    http: {
      method: ctx.method,
      path: ctx.path,
      status: ctx.status,
      duration_ms: Date.now() - startedAt,
    },
  };

  if (ctx.path === '/health') {
    log.debug('HTTP request completed', fields);
    return;
  }

  if (ctx.status >= 500) {
    log.error('HTTP request completed', fields);
    return;
  }

  if (ctx.status >= 400) {
    log.warn('HTTP request completed', fields);
    return;
  }

  log.info('HTTP request completed', fields);
}
