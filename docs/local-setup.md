# Local Setup

This guide covers three ways to run AI-Media Workbench: the mock demo (no external tools), real local transcription, and configurable analysis providers.

Copy `.env.example` to `.env.local` when you need provider configuration. Never commit `.env.local`.

## Mock demo (no `.env` required)

The fastest path to explore the product:

```bash
pnpm install
pnpm db:seed
pnpm dev
```

Open [http://localhost:3000/demo](http://localhost:3000/demo). Seeded sample data and mock transcription/analysis providers require no API keys or local models.

In mock mode, local project pages show **Mock transcription** and **Mock analysis** in the processing sidebar before you start work.

## Provider status

Local project pages show the active transcription, analysis, and context providers in the processing sidebar. If a variable is missing or invalid (for example `ANALYSIS_PROVIDER=openai` without `OPENAI_API_KEY`), the UI shows a warning and the resolved fallback.

CLI checks print the same requested/resolved summary:

```bash
pnpm analysis:check
pnpm transcription:check
pnpm context-selector:check
```

## Local Whisper CLI

Use the Whisper command-line tool for real transcription on your machine.

```env
TRANSCRIPTION_PROVIDER=local-whisper
WHISPER_COMMAND=whisper
WHISPER_MODEL=base
```

- `WHISPER_COMMAND`: path to the Whisper binary (default: `whisper` on PATH).
- `WHISPER_MODEL`: model size (`tiny`, `base`, `small`, `medium`, `large`).

If ffmpeg is not on PATH, set:

```env
FFMPEG_COMMAND=ffmpeg
```

`FFMPEG_COMMAND` is the command or full path used for clip export and media processing (default: `ffmpeg`).

## faster-whisper

Use the Python faster-whisper runner for GPU-accelerated transcription.

```env
TRANSCRIPTION_PROVIDER=faster-whisper
FASTER_WHISPER_COMMAND=python3
FASTER_WHISPER_MODEL=small
FASTER_WHISPER_DEVICE=auto
FASTER_WHISPER_COMPUTE_TYPE=auto
```

Adjust `FASTER_WHISPER_DEVICE` (`auto`, `cpu`, `cuda`) and `FASTER_WHISPER_COMPUTE_TYPE` (`auto`, `int8`, `float16`, etc.) for your hardware.

Set `FFMPEG_COMMAND` if ffmpeg is not on PATH (same as above).

## Analysis providers

Choose how chapters, extracted items, and Q&A are generated:

| Provider | Key variables | Notes |
|----------|---------------|-------|
| `mock` | `ANALYSIS_PROVIDER=mock` | Deterministic output; no server or API key |
| `llama-cpp` | `LLAMA_CPP_BASE_URL`, `LLAMA_CPP_MODEL` | OpenAI-compatible llama.cpp server |
| `openai` | `OPENAI_API_KEY`, `OPENAI_MODEL`, `OPENAI_BASE_URL` | OpenAI or compatible APIs |

Shared analysis settings:

```env
ANALYSIS_MAX_TOKENS=2048
OPENAI_MAX_COMPLETION_TOKENS=4096
ANALYSIS_STAGE_TIMEOUT_MS=120000
```

- `ANALYSIS_MAX_TOKENS`: max output tokens for llama.cpp analysis (default: 2048).
- `OPENAI_MAX_COMPLETION_TOKENS`: override for OpenAI `max_completion_tokens` when using `ANALYSIS_PROVIDER=openai`.
- `ANALYSIS_STAGE_TIMEOUT_MS`: per-stage timeout in milliseconds for chapter and extracted-item generation (default: 120000).

Example llama.cpp:

```env
ANALYSIS_PROVIDER=llama-cpp
LLAMA_CPP_BASE_URL=http://localhost:8033/v1
LLAMA_CPP_MODEL=your-model-id
```

Example OpenAI:

```env
ANALYSIS_PROVIDER=openai
OPENAI_API_KEY=sk-your-key-here
OPENAI_MODEL=gpt-4o-mini
OPENAI_BASE_URL=https://api.openai.com/v1
```

Use placeholder values only in docs; keep real keys in `.env.local`.

## Context strategy

Controls how transcript segments are selected for Q&A and analysis:

```env
CONTEXT_STRATEGY=full
# or
CONTEXT_STRATEGY=keyword
```

- `full`: send up to 120 segments from the full transcript (default).
- `keyword`: SQLite FTS keyword search with neighbor expansion (faster on long transcripts).

## Smoke checks

Run targeted checks from `package.json` after configuring providers:

```bash
pnpm transcription:check   # requires Whisper/faster-whisper + optional test media
pnpm llama:check           # requires running llama.cpp server
pnpm analysis:check        # requires configured analysis provider
pnpm storage:check         # local media storage
pnpm verify                # typecheck + lint + unit tests
```

Some checks need external binaries, a running server, or a test media file (`TRANSCRIPTION_TEST_MEDIA_PATH` in `.env.example`). Failures usually mean a missing binary, wrong path, or provider not running—not a broken app install.
