"""手绘抖动：同一条线每一帧的抖动完全一致（固定种子），所以不会闪烁。算法与旧引擎一致，画风无缝延续。"""
import numpy as np


def _i32(v):
    return ((v + 2 ** 31) % 2 ** 32) - 2 ** 31


def rng(seed):
    a = [_i32(seed)]

    def nxt():
        a[0] = _i32(a[0] + 0x6D2B79F5)
        x = a[0] & 0xFFFFFFFF
        t = (x ^ (x >> 15)) * (1 | x) & 0xFFFFFFFF
        t = (t + ((t ^ (t >> 7)) * (61 | t) & 0xFFFFFFFF)) & 0xFFFFFFFF ^ t
        return ((t ^ (t >> 14)) & 0xFFFFFFFF) / 4294967296
    return nxt


def seed_of(p):
    a, b, m = p[0], p[-1], p[len(p) >> 1]
    return _i32(round(a[0] * 7.1 + a[1] * 13.3 + b[0] * 3.7 + b[1] * 5.9 + m[0] * 1.3 + m[1] * 2.9) * 2654435761 + len(p) * 97)


def densify(p, step=7.0):
    seg = np.diff(p, axis=0)
    ln = np.hypot(seg[:, 0], seg[:, 1])
    n = np.maximum(1, np.ceil(ln / step)).astype(int)
    idx = np.repeat(np.arange(len(seg)), n)
    u = (np.concatenate([np.arange(1, k + 1) / k for k in n]))[:, None]
    return np.vstack([p[:1], p[idx] + seg[idx] * u])


_CACHE = {}


def roughen(p, amp):
    if not amp or len(p) < 2:
        return p
    key = (p.tobytes(), amp)
    hit = _CACHE.get(key)
    if hit is not None:
        return hit
    d = densify(p)
    r = rng(seed_of(p))
    p1, p2, q1, q2 = r() * 6.28, r() * 6.28, .010 + r() * .010, .03 + r() * .02
    s = np.concatenate([[0.0], np.cumsum(np.hypot(*np.diff(d, axis=0).T))])
    a = d[np.r_[0, np.arange(len(d) - 1)]]
    b = d[np.r_[np.arange(1, len(d)), len(d) - 1]]
    nx, ny = -(b[:, 1] - a[:, 1]), b[:, 0] - a[:, 0]
    ln = np.hypot(nx, ny); ln[ln == 0] = 1
    off = amp * (.7 * np.sin(s * q1 + p1) + .3 * np.sin(s * q2 + p2))
    out = d + np.stack([nx / ln * off, ny / ln * off], 1)
    if len(_CACHE) > 60000:
        _CACHE.clear()
    _CACHE[key] = out
    return out


def cumlen(p):
    return np.concatenate([[0.0], np.cumsum(np.hypot(*np.diff(p, axis=0).T))]) if len(p) > 1 else np.zeros(1)


def cut(p, cs, length):
    """截取折线的前 length 长度（cs 为累计长度）。"""
    i = int(np.searchsorted(cs, length))
    if i >= len(p):
        return p
    if i == 0:
        return p[:1]
    k = (length - cs[i - 1]) / ((cs[i] - cs[i - 1]) or 1)
    return np.vstack([p[:i], p[i - 1] + (p[i] - p[i - 1]) * k])
