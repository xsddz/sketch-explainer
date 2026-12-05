"""sketch —— 手绘风视频引擎（Python + Skia）

画面代码（项目的 scenes.py）里一般这样用：

    from sketch import *

    @scene(cams=lambda e: [cam(e.S - .2, 960, 540)])
    def opening(c, e):
        c.draw(circ(960, 540, 120, fill='sand'), at=e.T(0))

完整说明见 .agents/skills/sketch-video/engine.md。
"""
from .style import C, col, font, measure
from .geom import S, L, poly, closed, circ, dot, arc, rect, path, arrow, tf, axes, curve, blob, bbox
from .motion import clamp, lerp, ease, ease_in, ease_out, back, spring, prog, spread, wave, smooth, mix_pose, track
from .character import POSES, person, walk_pose, squash, blink, bob
from .stage import scene, cam, sfx

__all__ = [
    'C', 'col', 'font', 'measure',
    'S', 'L', 'poly', 'closed', 'circ', 'dot', 'arc', 'rect', 'path', 'arrow', 'tf', 'axes', 'curve', 'blob', 'bbox',
    'clamp', 'lerp', 'ease', 'ease_in', 'ease_out', 'back', 'spring', 'prog', 'spread', 'wave', 'smooth', 'mix_pose', 'track',
    'POSES', 'person', 'walk_pose', 'squash', 'blink', 'bob',
    'scene', 'cam', 'sfx',
]
