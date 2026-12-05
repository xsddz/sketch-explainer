"""程序合成的背景音乐（不联网、不用素材）。

在 project.json 里配置：
  "music": {"style": "musicbox", "vol": 0.16, "tempo": 76, "seed": 3}
  "music": {"style": "pad", "vol": 0.10}
  "music": {"file": "music/xxx.mp3", "vol": 0.15}        也可以用自己的音乐文件（循环到片长）
  可选 "duck": 0.6   说话时音乐压低的程度（0 不压低，1 完全静音），默认 0.55

风格：
  musicbox  音乐盒：五声音阶的分解和弦与简单旋律，适合童话、温暖的故事
  pad       柔和铺底：缓慢的和弦长音，没有节奏，适合讲解
  kalimba   拇指琴：比音乐盒更圆润、更慢，适合安静的段落
"""
import math

import numpy as np

SR = 24000
A4 = 440.0
# 和弦进行：I – vi – IV – V（C 大调），每个和弦两小节
PROG = [[0, 4, 7], [-3, 0, 4], [-7, -3, 0], [-5, -1, 2]]
PENTA = [0, 2, 4, 7, 9]


def hz(semi, base=60):
    """MIDI 音高 → 频率（base=60 为中央 C）。"""
    return A4 * 2 ** ((base + semi - 69) / 12)


def _note(freq, dur, kind):
    t = np.arange(int(dur * SR)) / SR
    if kind == 'musicbox':
        y = np.sin(2 * math.pi * freq * t) + .25 * np.sin(2 * math.pi * freq * 3.01 * t) * np.exp(-t * 6) + .1 * np.sin(2 * math.pi * freq * 5.4 * t) * np.exp(-t * 12)
        env = np.clip(t / .003, 0, 1) * np.exp(-t / .55)
    elif kind == 'kalimba':
        y = np.sin(2 * math.pi * freq * t) + .18 * np.sin(2 * math.pi * freq * 5.95 * t) * np.exp(-t * 15)
        env = np.clip(t / .006, 0, 1) * np.exp(-t / .8)
    else:   # pad
        y = sum(np.sin(2 * math.pi * freq * k * t + k) / k for k in (1, 2, 3)) * (1 + .1 * np.sin(2 * math.pi * .3 * t))
        a = min(1.2, dur / 3)
        env = np.clip(t / a, 0, 1) * np.clip((dur - t) / a, 0, 1)
    return (y * env).astype(np.float32)


def _reverb(x, mix=.25):
    out = x.copy()
    for d, g in ((.031, .5), (.047, .45), (.071, .4), (.113, .32)):
        n = int(d * SR)
        y = np.zeros_like(x)
        for k in range(1, 6):
            if n * k < len(x):
                y[n * k:] += x[:-n * k] * (g ** k)
        out += y * mix
    return out


def compose(duration, style='musicbox', tempo=76, seed=1, **_):
    """生成整首背景音乐（单声道 float32，峰值约 0.8），首尾带淡入淡出。"""
    rng = np.random.default_rng(seed)
    n = int((duration + 2) * SR)
    out = np.zeros(n, np.float32)
    beat = 60 / tempo
    bar = beat * 4

    def put(sig, t0, g=1.0):
        s = int(t0 * SR)
        if s >= n:
            return
        e = min(n, s + len(sig))
        out[s:e] += sig[:e - s] * g

    if style == 'pad':
        t, i = 0.0, 0
        while t < duration + 2:
            ch = PROG[i % 4]
            for k, semi in enumerate(ch):
                put(_note(hz(semi, 48), bar * 2 + 1.5, 'pad'), t, .32 if k else .45)
            t += bar * 2; i += 1
        out = _reverb(out, .35)
    else:
        kind = style if style in ('musicbox', 'kalimba') else 'musicbox'
        # 8 小节的旋律动机，整首循环使用（保持连贯）
        motif = []
        for b in range(8):
            ch = PROG[(b // 2) % 4]
            notes = []
            for k in range(4 if kind == 'musicbox' else 2):
                if rng.random() < .8:
                    root = ch[0]
                    pool = [p for p in PENTA if (p - root) % 12 in ((c - root) % 12 for c in ch)] or PENTA
                    notes.append((k * (4 // (4 if kind == 'musicbox' else 2)), rng.choice(pool) + 12 * int(rng.random() < .35)))
            motif.append(notes)
        t, b = 0.0, 0
        while t < duration + 2:
            ch = PROG[(b // 2) % 4]
            # 低音：每小节第一拍
            put(_note(hz(ch[0], 48), bar, kind), t, .5)
            # 分解和弦：每拍一个和弦音
            for k in range(4):
                put(_note(hz(ch[k % 3], 60), beat * 2, kind), t + k * beat, .28)
            # 旋律
            for k, semi in motif[b % 8]:
                put(_note(hz(semi, 72), beat * 3, kind), t + k * beat + beat * .5 * (b % 2), .4)
            t += bar; b += 1
        out = _reverb(out, .3)
    total = int(duration * SR)
    out = out[:total]
    tt = np.arange(total) / SR
    out *= np.clip(tt / 2.0, 0, 1) * np.clip((duration - tt) / 3.0, 0, 1)
    m = np.abs(out).max()
    return (out / m * .8).astype(np.float32) if m > 0 else out
