# AI-Media Workbench

AI-Media Workbench is a local-first audio and video analysis workbench. Upload media (or use seeded sample data), get searchable transcripts, ask source-linked questions, review chapters and extracted insights, and export clips or subtitle files—all backed by SQLite on your machine.

## Why It Exists

Generated answers should link back to exact source moments in the media, not float away as unattributed text. Every Q&A response, chapter, and extracted item is tied to transcript timestamps so you can verify and jump to the evidence.

## Features

- Transcript viewer with media playback
- Real or mock transcription providers (`mock`, local Whisper CLI, faster-whisper)
- Source-linked Q&A with transcript context
- Auto-generated chapters
- Reviewable extracted items
- Clip export and SRT/VTT transcript export
- Local SQLite storage under `data/`

## Quickstart

No `.env` file is required for the seeded mock demo.

```bash
pnpm install
pnpm db:seed
pnpm dev
```

Open [http://localhost:3000/demo](http://localhost:3000/demo) to explore the workbench with preloaded sample data.

## Running Real Local Processing

For your own media, configure ffmpeg, a transcription provider, and an analysis provider in `.env.local`. See [docs/local-setup.md](docs/local-setup.md) for step-by-step paths (mock demo, local Whisper, faster-whisper, llama.cpp, OpenAI).

## Verification

```bash
pnpm verify
```

Runs typecheck, lint, and unit tests. Targeted smoke scripts (transcription, analysis, storage, and more) are listed in `package.json` for checking external tools and local pipelines.

## Documentation

- [Product overview](docs/product-overview.md)
- [Architecture](docs/architecture.md)
- [Architecture decisions](docs/decisions.md)
- [Local setup guide](docs/local-setup.md)

## Portfolio Notes

This is a local-first application. A hosted demo deployment is planned but not included in this repository yet. The `/demo` route uses seeded sample data and mock providers so the product can be explored without GPU infrastructure or API keys.

## Screenshots

Screenshots/GIFs to add before publishing:

- Demo workbench with transcript + media player
- Source-linked Q&A answer
- Chapters / extracted items review panel
