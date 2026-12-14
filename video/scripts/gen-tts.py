#!/usr/bin/env python3
import asyncio
import json
import math
import os
import re
import subprocess
import sys
from pathlib import Path

import edge_tts

VOICE = os.environ.get("ZZ_TTS_VOICE", "zh-CN-YunyangNeural")
RATE = os.environ.get("ZZ_TTS_RATE", "+2%")
FPS = 24
GAP_SUB_SEC = 0.45
GAP_SCENE_SEC = 0.75
LEAD_IN_SEC = 0.6
TAIL_OUT_SEC = 1.2


def ffprobe_duration(path: Path) -> float:
    out = subprocess.check_output(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "default=noprint_wrappers=1:nokey=1",
            str(path),
        ],
        text=True,
    ).strip()
    return float(out)


def split_caption_lines(text: str, max_len: int = 26) -> list[str]:
    text = re.sub(r"\s+", " ", text).strip()
    if len(text) <= max_len:
        return [text]
    # 按逗号、顿号、分号、冒号、破折号切分
    parts = re.split(r"([，、；：——。！？])", text)
    chunks = []
    buf = ""
    for i in range(0, len(parts), 2):
        seg = parts[i] + (parts[i + 1] if i + 1 < len(parts) else "")
        if not seg:
            continue
        if buf and len(buf) + len(seg) > max_len:
            chunks.append(buf.strip())
            buf = seg
        else:
            buf += seg
    if buf.strip():
        chunks.append(buf.strip())

    # 兜底：若某段依然过长则硬切
    final = []
    for c in chunks:
        while len(c) > max_len + 4:
            final.append(c[:max_len])
            c = c[max_len:]
        if c:
            final.append(c)
    return final


def format_vtt_time(sec: float) -> str:
    ms = int(round(max(0.0, sec) * 1000))
    h = ms // 3600000
    m = (ms % 3600000) // 60000
    s = (ms % 60000) // 1000
    rem = ms % 1000
    return f"{h:02d}:{m:02d}:{s:02d}.{rem:03d}"


async def synth_segment(text: str, out_mp3: Path) -> list[dict]:
    comm = edge_tts.Communicate(text, voice=VOICE, rate=RATE, boundary="SentenceBoundary")
    audio = bytearray()
    events = []
    async for chunk in comm.stream():
        if chunk["type"] == "audio":
            audio.extend(chunk["data"])
        elif chunk["type"] == "SentenceBoundary":
            start = chunk["offset"] / 1e7
            dur = chunk["duration"] / 1e7
            events.append({"start": start, "end": start + dur, "text": chunk["text"].strip()})
    out_mp3.write_bytes(audio)
    return events


def make_silence(path: Path, dur_sec: float):
    subprocess.check_call(
        [
            "ffmpeg",
            "-y",
            "-v",
            "error",
            "-f",
            "lavfi",
            "-i",
            "anullsrc=r=24000:cl=mono",
            "-t",
            f"{dur_sec:.3f}",
            "-c:a",
            "libmp3lame",
            "-b:a",
            "64k",
            str(path),
        ]
    )


async def run(chapter_id: str):
    video_root = Path(__file__).resolve().parent.parent
    cache_dir = video_root / ".cache" / chapter_id
    seg_dir = cache_dir / "segments"
    seg_dir.mkdir(parents=True, exist_ok=True)
    pub_gen_dir = video_root / "public" / "generated"
    pub_gen_dir.mkdir(parents=True, exist_ok=True)
    out_dir = video_root / "out"
    out_dir.mkdir(parents=True, exist_ok=True)

    script = json.loads((cache_dir / "script.json").read_text("utf-8"))

    # 构造顺序分段列表
    jobs = [("intro", script["intro"]["speech"])]
    for p in script["passages"]:
        jobs.append((f"p{p['index']}_a", p["phaseASpeech"]))
        jobs.append((f"p{p['index']}_b", p["phaseBSpeech"]))
    jobs.append(("outro", script["outro"]["speech"]))

    seg_results = {}
    for key, text in jobs:
        mp3_path = seg_dir / f"{key}.mp3"
        events = await synth_segment(text, mp3_path)
        dur = ffprobe_duration(mp3_path)
        seg_results[key] = {"path": mp3_path, "duration": dur, "events": events, "text": text}
        print(f"[tts] {key}: {dur:.2f}s ({len(text)} chars)")

    # 生成静音片段
    sil_lead = seg_dir / "sil_lead.mp3"
    sil_sub = seg_dir / "sil_sub.mp3"
    sil_scene = seg_dir / "sil_scene.mp3"
    sil_tail = seg_dir / "sil_tail.mp3"
    make_silence(sil_lead, LEAD_IN_SEC)
    make_silence(sil_sub, GAP_SUB_SEC)
    make_silence(sil_scene, GAP_SCENE_SEC)
    make_silence(sil_tail, TAIL_OUT_SEC)

    concat_files = [sil_lead]
    cursor = LEAD_IN_SEC
    subtitles = []
    chapter_marks = []

    def add_subtitles(seg_info: dict, seg_start: float):
        events = seg_info["events"]
        if not events:
            events = [{"start": 0.0, "end": seg_info["duration"], "text": seg_info["text"]}]
        for ev in events:
            lines = split_caption_lines(ev["text"], max_len=26)
            total_len = sum(len(x) for x in lines) or 1
            ev_dur = max(0.3, ev["end"] - ev["start"])
            t = seg_start + ev["start"]
            for line in lines:
                piece_dur = ev_dur * (len(line) / total_len)
                subtitles.append(
                    {
                        "startSec": round(t, 3),
                        "endSec": round(t + piece_dur, 3),
                        "text": line,
                    }
                )
                t += piece_dur

    # Intro
    intro_start = 0.0
    intro_seg = seg_results["intro"]
    concat_files.append(intro_seg["path"])
    add_subtitles(intro_seg, cursor)
    cursor += intro_seg["duration"]
    concat_files.append(sil_scene)
    cursor += GAP_SCENE_SEC
    intro_end = cursor

    chapter_marks.append({"id": "intro", "label": f"篇首导读 · {script['title']}", "startSec": 0.0})

    # Passages
    passage_props = []
    for p in script["passages"]:
        p_start = cursor
        seg_a = seg_results[f"p{p['index']}_a"]
        seg_b = seg_results[f"p{p['index']}_b"]

        concat_files.append(seg_a["path"])
        add_subtitles(seg_a, cursor)
        cursor += seg_a["duration"]

        concat_files.append(sil_sub)
        cursor += GAP_SUB_SEC
        phase_split_sec = cursor - p_start

        concat_files.append(seg_b["path"])
        add_subtitles(seg_b, cursor)
        cursor += seg_b["duration"]

        concat_files.append(sil_scene)
        cursor += GAP_SCENE_SEC
        p_end = cursor

        start_frame = int(round(p_start * FPS))
        end_frame = int(round(p_end * FPS))
        passage_props.append(
            {
                "passageId": p["passageId"],
                "index": p["index"],
                "totalPassages": p["totalPassages"],
                "original": p["original"],
                "translation": p["translation"],
                "keyTakeaway": p["keyTakeaway"],
                "annotations": p["annotations"],
                "startFrame": start_frame,
                "durationFrames": max(30, end_frame - start_frame),
                "phaseSplitFrame": max(15, int(round(phase_split_sec * FPS))),
            }
        )
        chapter_marks.append(
            {
                "id": p["passageId"],
                "label": f"第{p['index']}节 · {p['original'][:10]}…",
                "startSec": round(p_start, 2),
            }
        )

    # Outro
    outro_start = cursor
    outro_seg = seg_results["outro"]
    concat_files.append(outro_seg["path"])
    add_subtitles(outro_seg, cursor)
    cursor += outro_seg["duration"]
    concat_files.append(sil_tail)
    cursor += TAIL_OUT_SEC
    total_sec = cursor
    chapter_marks.append({"id": "outro", "label": "本篇总论", "startSec": round(outro_start, 2)})

    # 合并为单条主音轨（64k mono MP3，人声清晰、体积小）
    concat_list = cache_dir / "concat.txt"
    concat_list.write_text("\n".join(f"file '{p.as_posix()}'" for p in concat_files), "utf-8")
    master_mp3 = pub_gen_dir / f"{chapter_id}.mp3"
    subprocess.check_call(
        [
            "ffmpeg",
            "-y",
            "-v",
            "error",
            "-f",
            "concat",
            "-safe",
            "0",
            "-i",
            str(concat_list),
            "-ar",
            "24000",
            "-ac",
            "1",
            "-c:a",
            "libmp3lame",
            "-b:a",
            "64k",
            str(master_mp3),
        ]
    )

    real_duration = ffprobe_duration(master_mp3)
    total_frames = int(math.ceil(max(total_sec, real_duration) * FPS))
    intro_frames = int(round(intro_end * FPS))
    outro_start_frame = int(round(outro_start * FPS))
    outro_frames = max(30, total_frames - outro_start_frame)

    props = {
        "chapterId": script["chapterId"],
        "title": script["title"],
        "category": script["category"],
        "order": script["order"],
        "summary": script["summary"],
        "concepts": script["concepts"],
        "fps": FPS,
        "totalFrames": total_frames,
        "audioFile": f"generated/{chapter_id}.mp3",
        "intro": {
            "startFrame": 0,
            "durationFrames": intro_frames,
            "hook": script["summary"],
        },
        "passages": passage_props,
        "outro": {
            "startFrame": outro_start_frame,
            "durationFrames": outro_frames,
            "takeaways": script["outro"]["takeaways"],
            "closingLine": script["outro"]["closingLine"],
        },
        "subtitles": subtitles,
    }

    (cache_dir / "props.json").write_text(json.dumps(props, ensure_ascii=False, indent=2), "utf-8")

    # 导出 WebVTT
    vtt_lines = ["WEBVTT", ""]
    for idx, cue in enumerate(subtitles, 1):
        vtt_lines.append(str(idx))
        vtt_lines.append(f"{format_vtt_time(cue['startSec'])} --> {format_vtt_time(cue['endSec'])}")
        vtt_lines.append(cue["text"])
        vtt_lines.append("")
    (out_dir / f"{chapter_id}.vtt").write_text("\n".join(vtt_lines), "utf-8")

    meta = {
        "chapterId": chapter_id,
        "title": script["title"],
        "durationSec": round(real_duration, 2),
        "totalFrames": total_frames,
        "chapters": chapter_marks,
    }
    (out_dir / f"{chapter_id}.meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2), "utf-8")

    print(f"[tts] Master audio ready: {master_mp3.name} ({real_duration:.1f}s, {len(subtitles)} cues)")


if __name__ == "__main__":
    cid = sys.argv[1] if len(sys.argv) > 1 else "01-xiaoyao-you"
    asyncio.run(run(cid))
