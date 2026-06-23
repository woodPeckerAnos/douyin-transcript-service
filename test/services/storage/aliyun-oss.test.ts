import { describe, expect, it } from 'vitest';
import { extractOssRedirectEndpoint } from '../../../src/services/storage/providers/aliyun-oss.js';

describe('extractOssRedirectEndpoint', () => {
  it('extracts endpoint from OSS XML error body', () => {
    const error = new Error(
      'AccessDenied: The bucket you are attempting to access must be addressed using the specified endpoint. <Endpoint>oss-cn-guangzhou.aliyuncs.com</Endpoint>',
    );

    expect(extractOssRedirectEndpoint(error)).toBe('oss-cn-guangzhou.aliyuncs.com');
  });

  it('returns undefined for unrelated errors', () => {
    expect(extractOssRedirectEndpoint(new Error('network timeout'))).toBeUndefined();
  });
});
