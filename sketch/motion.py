"""缓动与节奏工具。所有函数都是纯函数：同一时刻永远得到同一结果（不要在画面代码里用随机数）。"""
import math


def clamp(v, a=0.0, b=1.0):
    return a if v < a else b if v > b else v


def lerp(a, b, u):
    return a + (b - a) * u


def ease(u):
    """缓入缓出（默认）。"""
    u = clamp(u)
    return 2 * u * u if u < .5 else 1 - (-2 * u + 2) ** 2 / 2


def ease_in(u):
    u = clamp(u)
    return u * u * u


def ease_out(u):
    u = clamp(u)
    return 1 - (1 - u) ** 3


def back(u, k=1.70158):
    """出场时略微冲过头再回来。"""
    u = clamp(u)
    return 1 + (k + 1) * (u - 1) ** 3 + k * (u - 1) ** 2


def spring(u, freq=3.0, damp=4.0):
    """弹簧：从 0 到 1，带衰减振荡。"""
    if u <= 0:
        return 0.0
    return 1 - math.exp(-damp * u) * math.cos(freq * 2 * math.pi * u)


def smooth(u):
    u = clamp(u)
    return u * u * (3 - 2 * u)


def prog(t, a, d):
    """t 在 [a, a+d] 区间里的进度 0..1。"""
    return clamp((t - a) / d) if d > 0 else (1.0 if t >= a else 0.0)


def spread(a, b, n, i):
    """在 [a, b] 之间均匀安排 n 个时刻，返回第 i 个。"""
    return a + (b - a) * (0 if n <= 1 else i / (n - 1))


def wave(t, period=1.0, amp=1.0, phase=0.0):
    return amp * math.sin(2 * math.pi * (t / period + phase))


def mix_pose(a, b, u):
    """姿势插值：数字、元组/列表、字典都会逐项插值，其他值在过半时切换。"""
    if isinstance(a, (int, float)) and isinstance(b, (int, float)):
        return a + (b - a) * u
    if isinstance(a, (tuple, list)) and isinstance(b, (tuple, list)) and len(a) == len(b):
        return type(a)(mix_pose(x, y, u) for x, y in zip(a, b))
    if isinstance(a, dict) and isinstance(b, dict):
        return {k: mix_pose(a.get(k, b.get(k)), b.get(k, a.get(k)), u) for k in set(a) | set(b)}
    return b if u >= .5 else a


def track(t, keys, blend=.3, fn=ease):
    """关键帧轨道：keys = [(时刻, 值), ...]。到达每个关键帧时，用 blend 秒从上一个值平滑过渡到新值。
    值可以是数字、元组或姿势字典。"""
    if not keys:
        return None
    cur = keys[0][1]
    for i in range(1, len(keys)):
        tk, v = keys[i]
        if t < tk:
            break
        u = fn((t - tk) / blend) if blend > 0 else 1.0
        cur = mix_pose(cur, v, u) if u < 1 else v
    return cur
