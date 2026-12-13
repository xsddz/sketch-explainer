"""这一期的画面。

动手之前：先在 script.md 写好视觉方向和导演阐述，并读 .agents/skills/sketch-video/style.md 和 engine.md。
不要参考其他项目的场景代码；画什么、怎么动，按这一期的内容来设计。

每个场景用 @scene 注册，函数名就是场景 id（必须和 narration.json 一致）。
时间：e.T(i, off) 第 i 句开始；e.E(i, off) 第 i 句结束；e.B(k, off) 第 k 个无对白节拍开始；e.S / e.Z 场景起止。
"""
from sketch import *


@scene
def opening(c, e):
    pass
