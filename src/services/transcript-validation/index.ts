import fs from 'node:fs/promises';
import path from 'node:path';
import { isDatabaseEnabled } from '../../db/pool.js';
import { getTranscriptValidationConfig } from './config.js';
import { DbTranscriptValidator } from './db-validator.js';
import type {
  RecognitionIndexEntry,
  TranscriptValidator,
  TranscriptionDecision,
} from './types.js';

interface RecognitionIndexDocument {
  version: 1;
  entries: Record<string, RecognitionIndexEntry>;
}

const INDEX_FILENAME = 'recognition-index.json';

function emptyDocument(): RecognitionIndexDocument {
  return { version: 1, entries: {} };
}

function indexPath(registryDir: string): string {
  return path.join(registryDir, INDEX_FILENAME);
}

class FileTranscriptValidator implements TranscriptValidator {
  private document: RecognitionIndexDocument | null = null;

  constructor(
    private readonly skipRecognized: boolean,
    private readonly registryDir: string,
  ) {}

  private async loadDocument(): Promise<RecognitionIndexDocument> {
    if (this.document) {
      return this.document;
    }

    try {
      const raw = await fs.readFile(indexPath(this.registryDir), 'utf8');
      const parsed = JSON.parse(raw) as RecognitionIndexDocument;
      if (parsed.version === 1 && parsed.entries) {
        this.document = parsed;
        return parsed;
      }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
        throw error;
      }
    }

    this.document = emptyDocument();
    return this.document;
  }

  private async saveDocument(document: RecognitionIndexDocument): Promise<void> {
    await fs.mkdir(this.registryDir, { recursive: true });
    await fs.writeFile(
      indexPath(this.registryDir),
      `${JSON.stringify(document, null, 2)}\n`,
      'utf8',
    );
    this.document = document;
  }

  async evaluate(videoId: string): Promise<TranscriptionDecision> {
    if (!this.skipRecognized) {
      return { action: 'proceed' };
    }

    const document = await this.loadDocument();
    const entry = document.entries[videoId];
    if (!entry) {
      return { action: 'proceed' };
    }

    return {
      action: 'skip',
      reason: 'already_recognized',
      filePath: entry.filePath,
    };
  }

  async markRecognized(videoId: string, filePath: string): Promise<void> {
    const document = await this.loadDocument();
    document.entries[videoId] = {
      videoId,
      filePath,
      recognizedAt: new Date().toISOString(),
    };
    await this.saveDocument(document);
  }
}

class NoopTranscriptValidator implements TranscriptValidator {
  async evaluate(): Promise<TranscriptionDecision> {
    return { action: 'proceed' };
  }

  async markRecognized(): Promise<void> {
    // Validation disabled — nothing to record.
  }
}

let cachedValidator: TranscriptValidator | null = null;

export function getTranscriptValidator(): TranscriptValidator {
  if (cachedValidator) {
    return cachedValidator;
  }

  const config = getTranscriptValidationConfig();
  if (isDatabaseEnabled()) {
    cachedValidator = new DbTranscriptValidator(
      config.TRANSCRIPT_VALIDATION_SKIP_RECOGNIZED,
    );
    return cachedValidator;
  }

  cachedValidator = config.TRANSCRIPT_VALIDATION_SKIP_RECOGNIZED
    ? new FileTranscriptValidator(
        true,
        config.TRANSCRIPT_VALIDATION_REGISTRY_DIR,
      )
    : new NoopTranscriptValidator();

  return cachedValidator;
}

/** Clear cached validator instance — for unit tests only. */
export function resetTranscriptValidatorForTests(): void {
  cachedValidator = null;
}

export type {
  RecognitionIndexEntry,
  TranscriptValidator,
  TranscriptionDecision,
} from './types.js';
