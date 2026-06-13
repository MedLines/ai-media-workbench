# Architecture Decisions

## 1. Local-first full pipeline, seeded demo mode

The full media pipeline is designed to run locally because transcription and local LLM inference are resource-heavy.

The demo route (`/demo`) uses preprocessed sample data and mock providers so the product can be viewed reliably without expensive infrastructure. A hosted deployment is not included in this repository yet.

## 2. No authentication in v1

This is not a multi-user platform in v1. Authentication would add complexity without improving the core product.

## 3. Source-linked output is a core product principle

Any generated answer, quote, chapter, or extracted item should link back to the exact transcript/media moment it came from.
