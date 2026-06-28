CREATE TABLE IF NOT EXISTS transcript_batches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_dir TEXT NOT NULL,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS transcripts (
  video_id TEXT PRIMARY KEY,
  batch_id UUID REFERENCES transcript_batches(id) ON DELETE SET NULL,
  input TEXT NOT NULL,
  raw_title TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  tags JSONB NOT NULL DEFAULT '[]',
  text TEXT NOT NULL,
  share_url TEXT,
  recognized_at TIMESTAMPTZ NOT NULL,
  asr JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_transcripts_recognized ON transcripts(recognized_at DESC);
