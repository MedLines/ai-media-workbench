# Architecture

AI-Media Workbench has two runtime modes:

## Demo Mode

Demo mode uses preprocessed sample data so the product can be viewed without local models, GPU infrastructure, or media processing.

## Local Mode

Local mode runs the real media pipeline on the user's machine:

```txt
Upload media
↓
Convert audio with ffmpeg
↓
Transcribe with whisper.cpp
↓
Store transcript
↓
Ask questions against transcript context