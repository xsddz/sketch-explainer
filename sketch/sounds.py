"""程序合成的音效（不联网、不用素材）。每个函数返回单声道 float32 数组（采样率 SR）。

在画面代码里这样用：
    @scene(sfx=lambda e: [sfx(e.T(2, .3), 'whoosh'), sfx(e.B(0), 'steps', n=6, gap=.45)])

也可以用项目里的音频文件：sfx(时刻, 'sounds/xxx.wav', vol=.5)

内置音效：whoosh 掠过  swish 轻挥  pop 啵  boing 弹簧  ding 叮  chime 铃铛  sparkle 闪光  tada 好消息
          step 一步  steps 一串脚步  tap 轻敲  thud 咚  tick 滴答  snore 呼噜  rise 上滑音  fall 下滑音
通用参数：vol 音量（默认 .6）、pitch 音高倍数（默认 1）
"""
import math

import numpy as np

SR = 24000


def _t(dur):
    return np.arange(int(dur * SR)) / SR


def _env(n, attack=.005, decay=None, sustain=1.0):
    t = np.arange(n) / SR
    a = np.clip(t / attack, 0, 1) if attack > 0 else np.ones(n)
    d = np.exp(-t / decay) if decay else np.ones(n)
    return (a * d * sustain).astype(np.float32)


def _norm(x, peak=.8):
    m = np.abs(x).max()
    return (x / m * peak).astype(np.float32) if m > 0 else x.astype(np.float32)


def _noise(n, seed=0):
    return np.random.default_rng(seed).standard_normal(n).astype(np.float32)


def _lowpass(x, cutoff):
    """一阶低通，cutoff 可以是常数或逐采样数组（Hz）。"""
    c = np.broadcast_to(np.asarray(cutoff, dtype=np.float64), x.shape)
    a = 1 - np.exp(-2 * math.pi * c / SR)
    y = np.empty_like(x)
    acc = 0.0
    for i in range(len(x)):
        acc += a[i] * (x[i] - acc)
        y[i] = acc
    return y


def _bandpass(x, center, q=1.5):
    lo = _lowpass(x, np.asarray(center) * (1 + 1 / q))
    return lo - _lowpass(lo, np.asarray(center) / (1 + 1 / q))


def _tone(freq, dur, partials=((1, 1.0),), decay=.4, attack=.004):
    t = _t(dur)
    f = np.broadcast_to(np.asarray(freq, dtype=np.float64), t.shape)
    ph = 2 * math.pi * np.cumsum(f) / SR
    y = sum(a * np.sin(ph * k) for k, a in partials)
    return (y * _env(len(t), attack, decay)).astype(np.float32)


# ------------------------------------------------------------ 内置音效
def whoosh(dur=.55, pitch=1.0, seed=1):
    n = int(dur * SR); u = np.linspace(0, 1, n)
    center = (300 + 2600 * np.sin(np.pi * u) ** 2) * pitch
    y = _bandpass(_noise(n, seed), center, 1.2)
    return _norm(y * np.sin(np.pi * u) ** 1.5, .7)


def swish(dur=.3, pitch=1.0, seed=2):
    return whoosh(dur, pitch * 1.6, seed)


def pop(pitch=1.0):
    t = _t(.12)
    f = (900 * np.exp(-t * 30) + 260) * pitch
    return _norm(_tone(f, .12, ((1, 1), (2, .2)), decay=.035), .8)


def boing(pitch=1.0, dur=.6):
    t = _t(dur)
    f = (180 + 160 * (1 - np.exp(-t * 9)) + 35 * np.sin(2 * math.pi * 14 * t) * np.exp(-t * 4)) * pitch
    return _norm(_tone(f, dur, ((1, 1), (2, .25)), decay=.25), .75)


def ding(pitch=1.0, dur=1.6):
    f = 1320 * pitch
    return _norm(_tone(f, dur, ((1, 1), (2.76, .35), (5.4, .12)), decay=.45), .6)


def chime(pitch=1.0, dur=2.2):
    f = 880 * pitch
    return _norm(_tone(f, dur, ((1, 1), (2.0, .4), (2.76, .3), (5.4, .15), (8.9, .05)), decay=.7), .55)


def sparkle(pitch=1.0, n=7, dur=.9, seed=3):
    r = np.random.default_rng(seed)
    out = np.zeros(int((dur + .6) * SR), np.float32)
    for i in range(n):
        s = int(i / n * dur * SR)
        x = _tone(r.uniform(1800, 3600) * pitch, .5, ((1, 1), (2.7, .2)), decay=.12) * r.uniform(.4, 1)
        out[s:s + len(x)] += x
    return _norm(out, .45)


def tada(pitch=1.0):
    out = np.zeros(int(2.2 * SR), np.float32)
    for i, k in enumerate([1, 1.25, 1.5, 2.0]):
        x = chime(pitch * k * .75, 1.8) * (.8 if i < 3 else 1)
        s = int(i * .09 * SR)
        out[s:s + len(x)] += x
    return _norm(out, .6)


def step(pitch=1.0, seed=4):
    n = int(.09 * SR)
    y = _lowpass(_noise(n, seed), 900 * pitch) * _env(n, .002, .02)
    y += _tone(110 * pitch, .09, decay=.03) * .6
    return _norm(y, .7)


def steps(n=4, gap=.4, pitch=1.0, seed=5):
    out = np.zeros(int((n * gap + .2) * SR), np.float32)
    for i in range(n):
        x = step(pitch * (1 if i % 2 else .92), seed + i)
        s = int(i * gap * SR)
        out[s:s + len(x)] += x
    return out


def tap(pitch=1.0):
    return _norm(_tone(2200 * pitch, .05, ((1, 1), (2.3, .4)), decay=.008), .6)


def thud(pitch=1.0, seed=6):
    t = _t(.4)
    y = _tone(75 * pitch * (1 + .6 * np.exp(-t * 25)), .4, decay=.12)
    n = len(y)
    y += _lowpass(_noise(n, seed), 400) * _env(n, .002, .04) * .8
    return _norm(y, .85)


def tick(pitch=1.0):
    return _norm(_tone(3200 * pitch, .02, decay=.004), .5)


def snore(dur=2.6, pitch=1.0, seed=7):
    n = int(dur * SR); t = np.arange(n) / SR
    breath = np.clip(np.sin(2 * math.pi * t / dur), 0, 1) ** 1.5          # 只在吸气那一半发声
    rumble = 1 + .8 * np.sin(2 * math.pi * 28 * pitch * t)               # 呼噜的颤动
    y = _lowpass(_noise(n, seed), 500 * pitch) * breath * rumble
    y += .3 * _tone(70 * pitch, dur, decay=None) * breath
    return _norm(y, .5)


def rise(dur=.5, pitch=1.0):
    t = _t(dur)
    return _norm(_tone(400 * pitch * 2 ** (t / dur * 1.2), dur, ((1, 1), (2, .15)), decay=None) * np.sin(np.pi * t / dur), .55)


def fall(dur=.5, pitch=1.0):
    t = _t(dur)
    return _norm(_tone(900 * pitch * 2 ** (-t / dur * 1.2), dur, ((1, 1), (2, .15)), decay=None) * np.sin(np.pi * t / dur), .55)


BUILTIN = {k: v for k, v in globals().items() if k in (
    'whoosh', 'swish', 'pop', 'boing', 'ding', 'chime', 'sparkle', 'tada', 'step', 'steps', 'tap', 'thud', 'tick', 'snore', 'rise', 'fall')}


def make(name, **opts):
    """按名称生成音效。未知参数会被忽略。"""
    if name not in BUILTIN:
        raise SystemExit(f'未知音效：{name}（内置：{" ".join(BUILTIN)}；也可以写项目里的音频文件路径）')
    fn = BUILTIN[name]
    code = fn.__code__
    ok = set(code.co_varnames[:code.co_argcount])
    return fn(**{k: v for k, v in opts.items() if k in ok})
