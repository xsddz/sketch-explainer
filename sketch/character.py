"""角色动作工具：挤压拉伸、眨眼、走路起伏。

引擎不提供现成的角色。需要角色时，在项目的 art.py 里从这一期的内容出发自己画，
写成"参数 → 形状列表"的函数，用 track() 在不同姿势之间平滑过渡。
"""
import math


def squash(t, at, amount=.3, dur=.45):
    """落地、撞击后的挤压回弹：返回 (sx, sy)。at 之前为 (1, 1)。"""
    if t < at:
        return 1.0, 1.0
    u = (t - at) / dur
    if u >= 1:
        return 1.0, 1.0
    k = amount * math.exp(-4 * u) * math.cos(u * math.pi * 2.5)
    return 1 + k * .6, 1 - k


def blink(t, seed=0, period=3.7, length=.13):
    """是否正在眨眼（每隔几秒眨一下，不同 seed 节奏不同）。"""
    p = period * (1 + .25 * math.sin(seed * 12.9898))
    ph = (t + seed * 1.37) % p
    return ph < length


def bob(t, period=.5, amp=6):
    """走路或跑动时身体的上下起伏（返回 y 偏移，向上为负）。"""
    return -abs(math.sin(math.pi * t / period)) * amp
