# Product Overview

AI-Media Workbench is a local-first tool for turning audio and video into searchable transcripts, source-linked Q&A, and reviewable media knowledge.

The core idea is that AI-generated answers should stay connected to the original media. Users should be able to move from an answer, chapter, quote, or transcript segment back to the exact source moment.

## Core Features

### Workbench layout

The project workbench has three columns:

1. **Media + chapters** — video or audio player with waveform, plus auto-generated chapter list
2. **Transcript** — virtualized, searchable segment list with per-row clip export
3. **Q&A / Extracts** — ask questions about the transcript, or review AI-extracted knowledge blocks

![Demo workbench](screenshots/demo-workbench.png)

### Transcript viewer

- Timestamped segments synced to playback
- Full-text search with previous / next match navigation
- Click a row to play that segment; edit text on local (non-demo) projects
- **Clip** links on each row download the segment as media via ffmpeg

### Source-linked Q&A

Ask natural-language questions about the transcript. Answers stream in with:

- Structured bullet points
- Quoted source excerpts
- Clickable **Sources** that seek the media player to the cited range

The demo workbench screenshot shows the full layout including a source-linked Q&A answer with clickable **Sources** citations.

Example question on the demo project:

> Why do eye surgeons use green laser light to repair a detached retina?

### Chapters

Chapters are generated from the transcript with titles and short summaries. Click a chapter to seek; the active chapter highlights during playback.

### Extracted items

The analysis pipeline produces reviewable blocks:

- **Insights** — synthesized takeaways
- **Quotes** — notable verbatim lines
- **Key moments** — timestamped highlights

Each item links to transcript citations. Approve or hide items in the **Extracts** tab.

![Extracts panel](screenshots/demo-extracts.png)

### Exports

From the project header **Export** menu:

| Export | Format | Notes |
|--------|--------|-------|
| Transcript | `.txt`, `.md`, `.srt`, `.vtt` | Requires a completed transcript |
| Full report | `.md` | Chapters, extracts, and transcript summary |
| Clip | media file | Per-segment or citation range via `/projects/{id}/clip` |

### Projects

Upload your own media at `/projects/new`. The projects list shows processing status, segment counts, and chapter counts.

### Demo mode

`/demo` loads seeded sample data (`pnpm db:seed`) with mock transcription and analysis providers. Q&A works on the demo; other mutations (regenerate chapters, edit transcript) are disabled. No API keys or local models required.

## Modes

| Mode | Route | Providers | Use case |
|------|-------|-----------|----------|
| Demo | `/demo` | Mock | Portfolio / first look |
| Local | `/projects/[id]` | Configurable via `.env.local` | Your own media on your machine |
