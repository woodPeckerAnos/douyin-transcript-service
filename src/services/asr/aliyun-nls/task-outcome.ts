import type { AsrSegment } from '../types.js';
import type { IsiTaskResult } from './types.js';

interface IsiSentence {
  Text?: string;
  BeginTime?: number;
  EndTime?: number;
}

interface IsiResultPayload {
  Sentences?: IsiSentence[];
}

const ISI_PENDING_STATUSES = new Set(['RUNNING', 'QUEUEING']);
const ISI_SUCCESS_STATUSES = new Set(['SUCCESS', 'SUCCESS_WITH_NO_VALID_FRAGMENT']);

export function mapIsiResult(result: IsiTaskResult): {
  text: string;
  segments: AsrSegment[];
} {
  if (result.Result == null || result.Result === '') {
    return { text: '', segments: [] };
  }

  const payload = parseIsiResultPayload(result.Result);
  if (payload.Sentences?.length) {
    const segments = payload.Sentences.map((s) => ({
      text: s.Text ?? '',
      beginTimeMs: s.BeginTime,
      endTimeMs: s.EndTime,
    }));
    return {
      text: segments.map((s) => s.text).join(''),
      segments,
    };
  }

  return {
    text: typeof result.Result === 'string' ? result.Result : '',
    segments: [],
  };
}

function parseIsiResultPayload(result: IsiTaskResult['Result']): IsiResultPayload {
  if (typeof result === 'string') {
    return JSON.parse(result) as IsiResultPayload;
  }
  return result as IsiResultPayload;
}

export function resolveIsiTaskOutcome(taskResult: IsiTaskResult):
  | { kind: 'pending' }
  | { kind: 'success'; text: string; segments: AsrSegment[] }
  | { kind: 'failure'; message: string } {
  const status = taskResult.StatusText;

  if (ISI_PENDING_STATUSES.has(status)) {
    return { kind: 'pending' };
  }

  if (ISI_SUCCESS_STATUSES.has(status)) {
    const { text, segments } = mapIsiResult(taskResult);
    return { kind: 'success', text, segments };
  }

  return {
    kind: 'failure',
    message: `录音文件识别失败 (${status}): ${taskResult.Result ?? taskResult.StatusText}`,
  };
}
