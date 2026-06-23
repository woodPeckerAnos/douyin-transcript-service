/** Unified transcription flow control returned by the validation module. */
export type TranscriptionDecision =
  | { action: 'proceed' }
  | {
      action: 'skip';
      reason: 'already_recognized';
      filePath: string;
    };

export interface RecognitionIndexEntry {
  videoId: string;
  filePath: string;
  recognizedAt: string;
}

/** Validates whether downstream transcription steps should run. */
export interface TranscriptValidator {
  evaluate(videoId: string): Promise<TranscriptionDecision>;
  markRecognized(videoId: string, filePath: string): Promise<void>;
}
