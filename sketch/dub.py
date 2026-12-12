"""配音与混音：按时间轴把每句语音排到音轨上，再混入背景音乐和音效，合进无声视频。

  ./video.sh dub <项目> [--bgm 音乐文件] [--bgm-vol 0.15] [--no-music] [--no-sfx]
  ./video.sh listen <项目>     只出纯配音 out/<输出名>_听稿.wav（不需要先渲染画面）

声音来源：
  语音      synth 的缓存（时间轴就是按真实语音时长排的，不需要变速）
  背景音乐  project.json 的 "music"（程序合成或自己的音乐文件，见 sketch/music.py），或命令行 --bgm
  音效      scenes.py 里各场景的 sfx=...（见 sketch/sounds.py）
音乐在说话时会自动压低。输出 out/<输出名>_配音.mp4，另存纯人声 _配音.voice.wav 和完整混音 _配音.mix.wav。
"""
import argparse
import json
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
import soundfile as sf

from .voice import FF, SR, Synth, Voices, generate, load, trim


def load_audio(path):
    """任意音频文件 → 单声道 float32（采样率 SR）。"""
    with tempfile.TemporaryDirectory() as d:
        out = Path(d) / 'a.wav'
        r = subprocess.run([FF, '-y', '-loglevel', 'error', '-i', str(path), '-ar', str(SR), '-ac', '1', str(out)], capture_output=True, text=True)
        if r.returncode:
            sys.exit(f'读不了音频文件：{path}\n{r.stderr[-500:]}')
        return sf.read(out, dtype='float32')[0]


def envelope(x, attack=.04, release=.45):
    """人声响度包络（快起慢落），用于压低背景音乐。"""
    a = np.abs(x)
    n = 240   # 10ms 一块，先降采样再平滑，速度快
    blocks = a[:len(a) // n * n].reshape(-1, n).max(1)
    env = np.zeros_like(blocks)
    ka, kr = 1 - np.exp(-n / SR / attack), 1 - np.exp(-n / SR / release)
    acc = 0.0
    for i, v in enumerate(blocks):
        acc += (ka if v > acc else kr) * (v - acc)
        env[i] = acc
    if not len(env):
        return np.zeros(len(x))
    full = np.repeat(env, n)
    return np.pad(full, (0, max(0, len(x) - len(full))), mode='edge')[:len(x)]


def place(track, sig, t, gain=1.0):
    s = int(t * SR)
    if s < 0 or s >= len(track):
        return
    e = min(len(track), s + len(sig))
    track[s:e] += sig[:e - s] * gain


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('project')
    ap.add_argument('--bgm', help='背景音乐文件（覆盖 project.json 的 music）')
    ap.add_argument('--bgm-vol', type=float, default=None)
    ap.add_argument('--no-music', action='store_true')
    ap.add_argument('--no-sfx', action='store_true')
    ap.add_argument('--listen', action='store_true', help='只生成纯配音听稿')
    args = ap.parse_args()

    pdir = Path(args.project).resolve()
    meta = json.loads((pdir / 'project.json').read_text('utf-8'))
    name = meta.get('output') or pdir.name
    video = pdir / 'out' / f'{name}.mp4'
    out = pdir / 'out' / f'{name}_配音.mp4'
    if not args.listen and not video.exists():
        sys.exit(f'还没有无声视频：{video}\n先运行 ./video.sh render {pdir.name}')
    tl = json.loads((pdir / 'build' / 'timeline.json').read_text('utf-8'))
    cues = [c for s in tl['scenes'] for c in s['cues']]
    print(f'▶ {name}：{len(cues)} 句')

    # ---- 人声 ----
    lines = [f"[{c['role']}] {c['text']}" if c.get('role') else c['text'] for c in cues]
    paths = generate(lines, Voices.load(pdir / 'voices.json'), Synth(), meta.get('lexicon'))
    total = tl['duration']
    clips, late = [], []
    for n, (c, p) in enumerate(zip(cues, paths)):
        a = trim(load(p))
        nxt = cues[n + 1]['start'] if n + 1 < len(cues) else total
        if c['start'] + len(a) / SR > nxt + .05:
            late.append(c['text'][:24])
        clips.append((c['start'], a))
    if late:
        print(f"  ⚠️ {len(late)} 句比时间轴长（时间轴可能过期，建议重新 synth）：{'；'.join(late[:3])}")
    total = max(total, max((s + len(a) / SR for s, a in clips), default=0) + .3)
    N = int(total * SR) + 1
    voice = np.zeros(N, np.float32)
    for s, a in clips:
        place(voice, a, s)
    voice *= .89 / (np.abs(voice).max() or 1.0)
    if args.listen:
        f = pdir / 'out' / f'{name}_听稿.wav'
        f.parent.mkdir(exist_ok=True)
        sf.write(f, voice, SR)
        print(f'✓ 已生成 {f.relative_to(pdir.parent.parent)}（{total:.1f} 秒）')
        return
    sf.write(out.with_suffix('.voice.wav'), voice, SR)
    mix = voice.copy()

    # ---- 背景音乐 ----
    mcfg = dict(meta.get('music') or {})
    if args.bgm:
        mcfg = {**mcfg, 'file': args.bgm}
    if args.bgm_vol is not None:
        mcfg['vol'] = args.bgm_vol
    if mcfg and not args.no_music:
        if mcfg.get('file'):
            f = Path(mcfg['file'])
            m = load_audio(f if f.is_absolute() else pdir / f)
            reps = int(np.ceil(N / max(1, len(m))))
            m = np.tile(m, reps)[:N]
            tt = np.arange(N) / SR
            m = m * np.clip(tt / 2, 0, 1) * np.clip((total - tt) / 3, 0, 1)
            m = m / (np.abs(m).max() or 1) * .8
            print(f'  背景音乐：{f.name}')
        else:
            from .music import compose
            m = compose(total, **mcfg)
            m = np.pad(m, (0, max(0, N - len(m))))[:N]
            print(f"  背景音乐：程序合成（{mcfg.get('style', 'musicbox')}）")
        duck = 1 - mcfg.get('duck', .55) * np.clip(envelope(voice) / .12, 0, 1)
        mix += m * mcfg.get('vol', .15) * duck

    # ---- 音效 ----
    if not args.no_sfx and (pdir / 'scenes.py').exists():
        import os
        os.environ['VIDEO_PROJECT'] = str(pdir)
        from .frame import Film
        from .sounds import make
        events = Film(str(pdir)).sfx_events()
        cache = {}
        for t, nm, o in events:
            key = (nm, json.dumps({k: v for k, v in o.items() if k != 'vol'}, sort_keys=True))
            if key not in cache:
                if '/' in nm or '.' in nm:
                    f = Path(nm)
                    cache[key] = load_audio(f if f.is_absolute() else pdir / f)
                else:
                    cache[key] = make(nm, **o)
            place(mix, cache[key], t, o.get('vol', .6))
        if events:
            print(f'  音效：{len(events)} 个')

    peak = np.abs(mix).max()
    if peak > .98:   # 软限幅，避免爆音
        mix = np.tanh(mix / peak * 1.4) / np.tanh(1.4) * .95
    mixf = out.with_suffix('.mix.wav')
    sf.write(mixf, mix.astype(np.float32), SR)

    r = subprocess.run([FF, '-y', '-hide_banner', '-loglevel', 'error', '-i', str(video), '-i', str(mixf),
                        '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k',
                        '-t', f'{total:.2f}', '-movflags', '+faststart', str(out)], capture_output=True, text=True)
    if r.returncode:
        sys.exit('ffmpeg 失败：\n' + r.stderr[-1500:])
    print(f'✓ 已生成 {out.relative_to(pdir.parent.parent)}')


if __name__ == '__main__':
    main()
