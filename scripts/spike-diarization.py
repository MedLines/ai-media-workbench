#!/usr/bin/env python3
# SPIKE / THROWAWAY — plan 011 speaker diarization spike. Do not import from production code.
#
# Approach 3 (no HuggingFace token): SpeechBrain ECAPA embeddings + agglomerative clustering.
# Usage:
#   .venv-spike-diarization/bin/python scripts/spike-diarization.py <media> [--num-speakers N] [--merge]
#
# Prints JSON to stdout; logs to stderr.

from __future__ import annotations

import argparse
import json
import subprocess
import sys
import time
from pathlib import Path


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="Spike: local speaker diarization prototype")
    parser.add_argument("media", help="Input audio/video path")
    parser.add_argument(
        "--num-speakers",
        type=int,
        default=2,
        help="Target speaker count for clustering (default: 2)",
    )
    parser.add_argument(
        "--merge",
        action="store_true",
        help="Also run faster-whisper and emit merged segment preview",
    )
    parser.add_argument(
        "--whisper-python",
        default=".venv-faster-whisper/bin/python",
        help="Python for transcribe-faster-whisper.py",
    )
    parser.add_argument(
        "--overlap-threshold",
        type=float,
        default=0.5,
        help="Min overlap ratio to assign a speaker to a transcript segment",
    )
    return parser


def log(msg: str) -> None:
    print(msg, file=sys.stderr)


def load_audio_mono_16k(media_path: str):
    import numpy as np
    import torch
    import torchaudio

    waveform, sample_rate = torchaudio.load(media_path)
    if waveform.shape[0] > 1:
        waveform = waveform.mean(dim=0, keepdim=True)
    if sample_rate != 16000:
        waveform = torchaudio.functional.resample(waveform, sample_rate, 16000)
        sample_rate = 16000
    audio = waveform.squeeze(0).numpy().astype(np.float32)
    return audio, sample_rate


def window_energy(audio, sample_rate: int, start_s: float, end_s: float) -> float:
    start_idx = max(0, int(start_s * sample_rate))
    end_idx = min(len(audio), int(end_s * sample_rate))
    if end_idx <= start_idx:
        return 0.0
    chunk = audio[start_idx:end_idx]
    return float((chunk * chunk).mean())


def diarize_ecapa_clustering(
    media_path: str,
    num_speakers: int,
) -> dict:
    import numpy as np
    import torch
    from sklearn.cluster import AgglomerativeClustering
    from speechbrain.inference.speaker import EncoderClassifier

    device = "cuda" if torch.cuda.is_available() else "cpu"
    log(f"device={device}")

    t0 = time.time()
    classifier = EncoderClassifier.from_hparams(
        source="speechbrain/spkrec-ecapa-voxceleb",
        savedir="pretrained_models/spkrec-ecapa-voxceleb",
        run_opts={"device": device},
    )
    model_load_s = time.time() - t0
    log(f"model_load_seconds={model_load_s:.1f}")

    audio, sample_rate = load_audio_mono_16k(media_path)
    duration_s = len(audio) / sample_rate
    log(f"media_duration_seconds={duration_s:.1f}")

    window_s = 1.5
    hop_s = 0.75
    min_energy = 1e-6

    windows: list[tuple[float, float]] = []
    embeddings: list[np.ndarray] = []

    t1 = time.time()
    pos = 0.0
    while pos < duration_s:
        end = min(duration_s, pos + window_s)
        if end - pos < 0.25:
            break
        energy = window_energy(audio, sample_rate, pos, end)
        if energy >= min_energy:
            start_idx = int(pos * sample_rate)
            end_idx = int(end * sample_rate)
            chunk = torch.from_numpy(audio[start_idx:end_idx]).unsqueeze(0)
            with torch.no_grad():
                emb = classifier.encode_batch(chunk).squeeze().cpu().numpy()
            embeddings.append(emb)
            windows.append((pos, end))
        pos += hop_s

    if len(embeddings) < num_speakers:
        raise RuntimeError(
            f"Only {len(embeddings)} voiced windows found; need at least {num_speakers} for clustering",
        )

    matrix = np.vstack(embeddings)
    clustering = AgglomerativeClustering(
        n_clusters=num_speakers,
        metric="cosine",
        linkage="average",
    )
    labels = clustering.fit_predict(matrix)

    # Merge adjacent windows with the same label into turns.
    turns: list[dict] = []
    for (start, end), label in zip(windows, labels, strict=True):
        speaker = f"SPEAKER_{int(label):02d}"
        if turns and turns[-1]["speaker"] == speaker and start <= turns[-1]["end"] + hop_s:
            turns[-1]["end"] = end
        else:
            turns.append({"start": start, "end": end, "speaker": speaker})

    elapsed = time.time() - t1
    return {
        "turns": turns,
        "elapsed_seconds": round(elapsed, 2),
        "model_load_seconds": round(model_load_s, 2),
        "device": device,
        "approach": "speechbrain-ecapa-clustering",
        "num_speakers_requested": num_speakers,
        "num_speakers_observed": len({t["speaker"] for t in turns}),
        "voiced_windows": len(windows),
        "media_duration_seconds": round(duration_s, 2),
    }


def overlap_seconds(seg_start: float, seg_end: float, turn_start: float, turn_end: float) -> float:
    return max(0.0, min(seg_end, turn_end) - max(seg_start, turn_start))


def assign_speaker_to_segment(
    seg_start: float,
    seg_end: float,
    turns: list[dict],
    threshold: float,
) -> str | None:
    seg_len = max(1e-6, seg_end - seg_start)
    best_speaker = None
    best_overlap = 0.0
    for turn in turns:
        overlap = overlap_seconds(seg_start, seg_end, turn["start"], turn["end"])
        if overlap > best_overlap:
            best_overlap = overlap
            best_speaker = turn["speaker"]
    if best_overlap / seg_len >= threshold:
        return best_speaker
    return None


def run_faster_whisper(media_path: str, whisper_python: str) -> list[dict]:
    script = Path(__file__).resolve().parent / "transcribe-faster-whisper.py"
    proc = subprocess.run(
        [whisper_python, str(script), "--input", media_path, "--model", "small"],
        capture_output=True,
        text=True,
        check=False,
    )
    if proc.returncode != 0:
        raise RuntimeError(
            f"faster-whisper failed ({proc.returncode}): {proc.stderr.strip() or proc.stdout.strip()}",
        )
    payload = json.loads(proc.stdout)
    return payload.get("segments", [])


def merge_preview(
    whisper_segments: list[dict],
    turns: list[dict],
    threshold: float,
) -> list[dict]:
    merged = []
    for seg in whisper_segments:
        start = float(seg.get("start", 0.0))
        end = float(seg.get("end", 0.0))
        text = (seg.get("text") or "").strip()
        speaker = assign_speaker_to_segment(start, end, turns, threshold)
        merged.append(
            {
                "start": start,
                "end": end,
                "text": text,
                "speaker": speaker,
                "preview": f"[{speaker or '?'}] {text}",
            },
        )
    return merged


def main() -> int:
    parser = build_parser()
    args = parser.parse_args()
    media_path = str(Path(args.media).resolve())
    if not Path(media_path).exists():
        print(f"Media not found: {media_path}", file=sys.stderr)
        return 1

    try:
        result = diarize_ecapa_clustering(media_path, args.num_speakers)
    except Exception as exc:
        print(f"Diarization failed: {exc}", file=sys.stderr)
        return 2

    if args.merge:
        try:
            whisper_segments = run_faster_whisper(media_path, args.whisper_python)
            result["merged_segments"] = merge_preview(
                whisper_segments,
                result["turns"],
                args.overlap_threshold,
            )
            assigned = sum(1 for s in result["merged_segments"] if s["speaker"])
            result["merge_stats"] = {
                "whisper_segments": len(whisper_segments),
                "assigned_speaker": assigned,
                "unassigned": len(whisper_segments) - assigned,
                "overlap_threshold": args.overlap_threshold,
            }
        except Exception as exc:
            print(f"Merge step failed: {exc}", file=sys.stderr)
            return 3

    print(json.dumps(result, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
