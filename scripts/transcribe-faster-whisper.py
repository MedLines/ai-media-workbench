#!/usr/bin/env python3
import argparse
import json
import sys


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="Transcribe audio/video with faster-whisper")
    parser.add_argument("--input", required=True, help="Input media path")
    parser.add_argument("--model", default="small", help="Model name (e.g. small, medium, large-v3)")
    parser.add_argument("--device", default="auto", help="Device (auto/cpu/cuda)")
    parser.add_argument("--compute-type", default="auto", help="Compute type (auto/int8/float16/etc)")
    return parser


def main() -> int:
    parser = build_parser()
    args = parser.parse_args()

    try:
        from faster_whisper import WhisperModel
    except Exception as exc:
        print(
            "faster-whisper is not installed. Install with: pip install faster-whisper",
            file=sys.stderr,
        )
        print(f"Import error: {exc}", file=sys.stderr)
        return 2

    try:
        model = WhisperModel(args.model, device=args.device, compute_type=args.compute_type)
    except Exception as exc:
        print(
            f"Failed to initialize faster-whisper model '{args.model}' (device={args.device}, compute_type={args.compute_type}): {exc}",
            file=sys.stderr,
        )
        return 3

    try:
        segments_iter, info = model.transcribe(
            args.input,
            vad_filter=True,
            condition_on_previous_text=False,
        )
    except Exception as exc:
        print(f"faster-whisper transcription failed: {exc}", file=sys.stderr)
        return 4

    segments = []
    for seg in segments_iter:
        text = (getattr(seg, "text", "") or "").strip()
        if not text:
            continue

        item = {
            "start": float(getattr(seg, "start", 0.0) or 0.0),
            "end": float(getattr(seg, "end", 0.0) or 0.0),
            "text": text,
        }

        no_speech_prob = getattr(seg, "no_speech_prob", None)
        if isinstance(no_speech_prob, (int, float)):
            item["no_speech_prob"] = float(no_speech_prob)

        avg_logprob = getattr(seg, "avg_logprob", None)
        if isinstance(avg_logprob, (int, float)):
            item["avg_logprob"] = float(avg_logprob)

        compression_ratio = getattr(seg, "compression_ratio", None)
        if isinstance(compression_ratio, (int, float)):
            item["compression_ratio"] = float(compression_ratio)

        segments.append(item)

    output = {
        "segments": segments,
        "info": {
            "language": getattr(info, "language", None),
            "duration": getattr(info, "duration", None),
            "duration_after_vad": getattr(info, "duration_after_vad", None),
        },
    }
    print(json.dumps(output))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
