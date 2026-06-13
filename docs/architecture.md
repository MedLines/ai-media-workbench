# Architecture

AI-Media Workbench is a Next.js App Router application with local-first data stored in SQLite (Drizzle ORM) under the `data/` directory.

## Demo mode

Demo mode uses seeded sample data and mock transcription/analysis providers. No local models, GPU, or ffmpeg are required. Run `pnpm db:seed` and open `/demo` to explore the workbench.

## Local mode

Local mode runs the real media pipeline on the user's machine:

```txt
Upload media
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

All generated output (answers, chapters, extracted items) links back to transcript timestamps and media moments.
