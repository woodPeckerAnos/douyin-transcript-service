-- Migration: 002_schema_comments
-- Service:  douyin-transcript-service
-- Database: douyin_transcript
-- Purpose:  表/字段语义注释（PostgreSQL COMMENT，可被 tbls 等工具导出）

COMMENT ON TABLE transcript_batches IS '一次批量文案提取任务的批次元数据';
COMMENT ON COLUMN transcript_batches.id IS '批次 UUID';
COMMENT ON COLUMN transcript_batches.task_dir IS '本批次在文件存储中的任务目录（兼容 JSON 落盘模式）';
COMMENT ON COLUMN transcript_batches.started_at IS '批次开始时间';

COMMENT ON TABLE transcripts IS '单条视频的文案/ASR 识别结果';
COMMENT ON COLUMN transcripts.video_id IS '抖音 video_id，主键';
COMMENT ON COLUMN transcripts.batch_id IS '所属批次；删除批次时 SET NULL';
COMMENT ON COLUMN transcripts.input IS '原始输入（分享链接或文本）';
COMMENT ON COLUMN transcripts.raw_title IS '页面原始标题';
COMMENT ON COLUMN transcripts.title IS '清洗后的标题';
COMMENT ON COLUMN transcripts.description IS '视频描述';
COMMENT ON COLUMN transcripts.tags IS '标签字符串数组 JSON';
COMMENT ON COLUMN transcripts.text IS 'ASR 合并后的全文';
COMMENT ON COLUMN transcripts.share_url IS '分享链接';
COMMENT ON COLUMN transcripts.recognized_at IS 'ASR 完成时间';
COMMENT ON COLUMN transcripts.asr IS 'ASR 详情 JSON，结构见 Projects/schemas/db/douyin-transcript/transcript-asr.schema.json';
COMMENT ON COLUMN transcripts.created_at IS '首次写入时间';
COMMENT ON COLUMN transcripts.updated_at IS '最近更新 time';
