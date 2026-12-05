"""角色工具：姿势插值、走路、挤压拉伸、眨眼，以及一个基础的圆头小人。

具体作品里的角色（兔子、乌龟、某个职业的人……）建议在项目的 art.py 里自己画，
写成"参数 → 形状列表"的函数，用 track() 在不同姿势之间平滑过渡。
"""
import math

from .geom import L, arc, circ, dot, path, poly
from .motion import clamp

# 小人的姿势：{la/ra: [上臂角, 前臂相对角], ll/rl: [大腿角, 小腿相对角], mood, tilt}，角度以竖直向下为 0，向外为正
POSES = {
    'stand': {'la': [14, 4], 'ra': [14, 4], 'll': [9, 0], 'rl': [9, 0]},
    'happy': {'la': [135, 15], 'ra': [135, 15], 'll': [14, 0], 'rl': [14, 0], 'mood': 'grin'},
    'wave': {'la': [14, 4], 'ra': [125, 30], 'll': [9, 0], 'rl': [9, 0], 'mood': 'smile'},
    'point': {'la': [14, 4], 'ra': [98, 0], 'll': [9, 0], 'rl': [9, 0], 'mood': 'smile'},
    'shrug': {'la': [55, -95], 'ra': [55, -95], 'll': [9, 0], 'rl': [9, 0], 'mood': 'flat'},
    'sad': {'la': [6, 0], 'ra': [6, 0], 'll': [5, 0], 'rl': [5, 0], 'mood': 'sad', 'tilt': 12},
    'think': {'la': [14, 4], 'ra': [30, -140], 'll': [9, 0], 'rl': [9, 0], 'mood': 'flat'},
    'sit': {'la': [25, -60], 'ra': [25, -60], 'll': [-90, 90], 'rl': [-80, 80], 'mood': 'smile'},
}


def walk_pose(phase, mood='smile', stride=24):
    s = math.sin(phase) * stride
    return {'la': [12 + s * .6, 8], 'ra': [12 - s * .6, 8], 'll': [6 + s, max(0, -s) * .6], 'rl': [6 - s, max(0, s) * .6], 'mood': mood}


def _limb(x, y, side, a1, a2, l1, l2):
    r1, r2 = math.radians(a1), math.radians(a1 + a2)
    ex, ey = x + side * math.sin(r1) * l1, y + math.cos(r1) * l1
    return [[x, y], [ex, ey], [ex + side * math.sin(r2) * l2, ey + math.cos(r2) * l2]]


def person(pose='stand', mood=None, color='ink', skin='white', hair=True, eyes='open'):
    """圆头小人，脚底在 (0, 0)，身高约 225。pose 可以是 POSES 里的名字或姿势字典。"""
    P = POSES[pose] if isinstance(pose, str) else pose
    mood = mood or P.get('mood', 'smile')
    tilt = math.radians(P.get('tilt', 0))
    hx, hy = math.sin(tilt) * 30, -192 + (1 - math.cos(tilt)) * 20
    sh = [circ(hx, hy, 31, 31, fill=skin, no_shift=True)]
    if hair:
        sh.append(path(f'M{hx - 6} {hy - 32} q6 -16 16 -8 q-8 -2 -6 8', w=3.5)[0])
    ex, ey = 11, hy - 4
    if eyes == 'closed':
        sh += [L(hx - ex - 5, ey, hx - ex + 4, ey, w=3), L(hx + ex - 4, ey, hx + ex + 5, ey, w=3)]
    else:
        sh += [dot(hx - ex, ey, 3.6, color), dot(hx + ex, ey, 3.6, color)]
    my = hy + 13
    if mood == 'smile':
        sh.append(arc(hx, my - 8, 12, 30, 150, w=3.2))
    elif mood == 'grin':
        sh.append(path(f'M{hx - 13} {my - 2} Q{hx} {my + 14} {hx + 13} {my - 2} Z', w=3.2, fill='white')[0])
    elif mood == 'sad':
        sh.append(arc(hx, my + 10, 11, 215, 325, w=3.2))
    elif mood == 'o':
        sh.append(circ(hx, my + 2, 5, 6, w=3))
    else:
        sh.append(L(hx - 8, my + 2, hx + 8, my + 2, w=3.2))
    nx = math.sin(tilt) * 4
    sh.append(L(nx, -161, 0, -80))
    sh.append(poly(_limb(0, -146, -1, *P['la'], 48, 44)))
    sh.append(poly(_limb(0, -146, 1, *P['ra'], 48, 44)))
    sh.append(poly(_limb(0, -80, -1, *P['ll'], 41, 41)))
    sh.append(poly(_limb(0, -80, 1, *P['rl'], 41, 41)))
    return sh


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
