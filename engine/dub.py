"""配音：按时间轴把每句语音排到一条音轨上，合进无声视频。

  ./video.sh dub <项目> [--bgm 背景音乐.mp3] [--bgm-vol 0.1]

输出 <项目>/out/<输出名>_配音.mp4，另存纯配音 <输出名>_配音.voice.wav。
语音来自 synth 的缓存；时间轴本身就是按真实语音时长排的，所以不需要变速。
"""
import argparse
import json
import subprocess
import sys
from pathlib import Path

import numpy as np
import soundfile as sf

sys.path.insert(0, str(Path(__file__).resolve().parent))
from voice import FF, SR, Synth, Voices, generate, load, trim  # noqa: E402

ap = argparse.ArgumentParser()
ap.add_argument("project")
ap.add_argument("--bgm", help="背景音乐，说话时自动压低")
ap.add_argument("--bgm-vol", type=float, default=0.10)
args = ap.parse_args()

PROJ = Path(args.project).resolve()
meta = json.loads((PROJ / "project.json").read_text("utf-8"))
name = meta.get("output") or PROJ.name
video = PROJ / "out" / f"{name}.mp4"
out = PROJ / "out" / f"{name}_配音.mp4"
voice_wav = PROJ / "out" / f"{name}_配音.voice.wav"
if not video.exists():
    sys.exit(f"还没有无声视频：{video}\n先运行 ./video.sh render {PROJ.name}")
tl = json.loads((PROJ / "build" / "timeline.json").read_text("utf-8"))
cues = [c for s in tl["scenes"] for c in s["cues"]]
print(f"▶ {video.name}：{len(cues)} 句")

# 时间轴里的文字已去掉 [角色] 标签，这里补回去，保证和 synth 时命中同一份缓存
lines = [f"[{c['role']}] {c['text']}" if c.get("role") else c["text"] for c in cues]
paths = generate(lines, Voices.load(PROJ / "voices.json"), Synth(), meta.get("lexicon"))

# ---- 排音轨：每句从它的开始时间念 ----
clips, late = [], []
for n, (c, p) in enumerate(zip(cues, paths)):
    a = trim(load(p))
    nxt = cues[n + 1]["start"] if n + 1 < len(cues) else tl["duration"]
    if c["start"] + len(a) / SR > nxt + 0.05:
        late.append(c["text"][:24])
    clips.append((c["start"], a))
if late:
    print(f"  ⚠️ {len(late)} 句比时间轴长（时间轴可能过期，建议重新 synth）：{'；'.join(late[:3])}")
total = max(tl["duration"], max(s + len(a) / SR for s, a in clips) + 0.3)
track = np.zeros(int(total * SR) + 1, dtype=np.float32)
for s, a in clips:
    i = int(s * SR)
    track[i:i + len(a)] += a
track *= 0.89 / (np.abs(track).max() or 1.0)   # 统一音量，留一点余量
sf.write(voice_wav, track, SR)


# ---- 合进视频 ----
def ff(a):
    r = subprocess.run([FF, "-y", "-hide_banner", "-loglevel", "error", *map(str, a)], capture_output=True, text=True)
    if r.returncode:
        sys.exit("ffmpeg 失败：\n" + r.stderr[-1500:])


inputs, filters, amap = ["-i", video, "-i", voice_wav], [], "1:a"
if args.bgm:
    inputs += ["-stream_loop", "-1", "-i", args.bgm]
    filters.append(
        "[1:a]asplit=2[v1][v2];"
        f"[2:a]volume={args.bgm_vol},afade=t=in:d=1.5,afade=t=out:st={max(0.0, total - 2):.2f}:d=2[b];"
        "[b][v1]sidechaincompress=threshold=0.03:ratio=6:attack=20:release=400[bd];"
        "[bd][v2]amix=inputs=2:duration=first:normalize=0[a]")
    amap = "[a]"
ff([*inputs, *(["-filter_complex", ";".join(filters)] if filters else []), "-map", "0:v", "-map", amap,
    "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-t", f"{total:.2f}", "-movflags", "+faststart", out])
print(f"✓ 已生成 {out.relative_to(PROJ.parent.parent)}")
