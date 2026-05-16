--> Statement Breakpoint
CREATE VIRTUAL TABLE IF NOT EXISTS transcript_segments_fts USING fts5(
  text,
  speaker,
  segment_id UNINDEXED,
  project_id UNINDEXED
);