# AI-Media Workbench

AI-Media Workbench is a local-first audio and video analysis workbench. Upload media (or use seeded sample data), get searchable transcripts, ask source-linked questions, review chapters and extracted insights, and export clips or subtitle files—all backed by SQLite on your machine.

## Why It Exists

Generated answers should link back to exact source moments in the media, not float away as unattributed text. Every Q&A response, chapter, and extracted item is tied to transcript timestamps so you can verify and jump to the evidence.

## Features

- **Three-panel workbench** — media player + chapters, searchable transcript, and Q&A / extracts sidebar
- **Waveform playback** — video or audio with precomputed waveform peaks and click-to-seek transcript rows
- **Transcription providers** — `mock`, local Whisper CLI, or faster-whisper (see [local setup](docs/local-setup.md))
- **Source-linked Q&A** — streaming answers with clickable citations that play the matching transcript range
- **Auto-generated chapters** — titled segments with summaries; click to seek
- **Reviewable extracted items** — insights, quotes, and key moments with approve / hide workflow
- **Exports** — media clips (ffmpeg), transcript files (`.txt`, `.md`, `.srt`, `.vtt`), and a full Markdown report
- **Local SQLite storage** under `data/` (never commit this directory)

## Quickstart

No `.env` file is required for the demo or the seeded mock projects.

```bash
pnpm install
pnpm db:seed
pnpm dev
```

Open [http://localhost:3000/demo](http://localhost:3000/demo) to explore the workbench with preloaded sample data. The demo needs no database: `pnpm dev` alone is enough for `/demo`, and `pnpm db:seed` adds the same project to `/projects`, where it uses your configured providers.

The demo loads Bill Hammack’s **“How a Laser Works”** video (`public/How_a_Laser_Works.webm`), a full transcript, chapters and extracted items, all bundled from `src/data/`.

### Example: source-linked Q&A

On the demo workbench, open the **Q&A** tab, tap a suggested question or type one, for example:

> Who built the first laser, and how?

The answer streams in with bullet points and **Sources**. Click a timestamp to play that moment in the media player.

Demo answers are pre-written (`src/lib/demo/scripted-qa.ts`) and cite real transcript segments. Typed questions are matched to them by keyword; anything else gets the transcript moments that mention it. Open a project under `/projects` to ask a real model, and to download any segment as a **Clip** via ffmpeg.

### Hosting the demo

`/demo` is static, so it deploys to Vercel (or any Next.js host) with no database, ffmpeg or API key. Set one environment variable:

```bash
NEXT_PUBLIC_HOSTED_DEMO=1
```

With it set, every other route redirects to `/demo` (they need the local database and models), and the header links to the source instead of Projects and New.

## Screenshots

![Home page](docs/screenshots/home.png)

| Demo workbench (transcript + source-linked Q&A) | Extracted items review |
|------------------------------------------------|------------------------|
| ![Demo workbench with transcript, media player, and Q&A](docs/screenshots/demo-workbench.png) | ![Extracts panel with reviewable knowledge blocks](docs/screenshots/demo-extracts.png) |

## Running Real Local Processing

For your own media:

1. Go to **New project** (`/projects/new`) and upload audio or video.
2. Copy `.env.example` to `.env.local` and configure ffmpeg, a transcription provider, and an analysis provider.
3. Open the project and click **Start processing** in the processing sidebar.

See [docs/local-setup.md](docs/local-setup.md) for step-by-step paths (mock demo, local Whisper, faster-whisper, llama.cpp, OpenAI).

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
