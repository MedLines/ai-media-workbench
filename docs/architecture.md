# Architecture

AI-Media Workbench is a Next.js App Router application with local-first data stored in SQLite (Drizzle ORM) under the `data/` directory.

## Routes

| Route | Purpose |
|-------|---------|
| `/` | Landing page with links to projects, demo, and new project |
| `/projects` | Project list with search and delete |
| `/projects/new` | Upload form for new local media projects |
| `/projects/[projectId]` | Full workbench (local mode) |
| `/demo` | Read-only demo workbench with seeded sample data |
| `/projects/[id]/media` | Stream uploaded media |
| `/projects/[id]/transcript?format=` | Download transcript (txt, md, srt, vtt) |
| `/projects/[id]/clip?startMs=&endMs=` | Export media clip via ffmpeg |
| `/projects/[id]/report` | Download full Markdown report |
| `/projects/[id]/qa/stream` | Streaming Q&A (POST) |
| `/projects/[id]/status` | Job progress polling (GET) |

## Demo mode

Demo mode uses seeded sample data and mock transcription/analysis providers. No local models, GPU, or ffmpeg are required to browse the UI (clip export still needs ffmpeg if you download clips).

Run `pnpm db:seed` and open `/demo` to explore the workbench. The demo project ID is `proj-demo-01`.

## Local mode

Local mode runs the real media pipeline on the user's machine:

```txt
Upload media (/projects/new)
↓
Store file under data/projects/{id}/
↓
ffmpeg clip/audio work (FFMPEG_COMMAND)
↓
Transcribe (mock | local-whisper | faster-whisper)
↓
Persist transcript + metadata (SQLite)
↓
Analysis (mock | llama-cpp | openai)
↓
Source-linked Q&A, chapters, extracted items
```

Transcription providers:

- **mock**: hardcoded segments for development and demo
- **local-whisper**: Whisper CLI via `WHISPER_COMMAND` / `WHISPER_MODEL`
- **faster-whisper**: Python runner via `FASTER_WHISPER_*` settings

Analysis providers:

- **mock**: deterministic text without external services
- **llama-cpp**: OpenAI-compatible server at `LLAMA_CPP_BASE_URL`
- **openai**: OpenAI or compatible API via `OPENAI_API_KEY`

Context selection for Q&A and analysis:

- **full**: up to 120 transcript segments
- **keyword**: SQLite FTS with neighbor expansion

## UI structure

The workbench (`ProjectWorkbench`) is shared between `/demo` and local projects:

- **Left column**: `WaveVideo` or `WavePlayer` + chapters panel
- **Center**: virtualized transcript with search
- **Right column**: Q&A panel (streaming) or extracts panel (review workflow)

Provider configuration is surfaced in the processing sidebar on local projects and via CLI smoke checks.

## Data model

SQLite tables (via Drizzle) store projects, transcript segments, chapters, extracted items, and Q&A messages. Media files and waveform peak JSON live on disk under `data/projects/{id}/`.

All generated output (answers, chapters, extracted items) links back to transcript timestamps and media moments through citation ranges (`segmentId`, `startMs`, `endMs`).
