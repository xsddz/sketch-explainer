"""这一期的画面。

动手之前：先在 script.md 写好导演阐述，并读 .agents/skills/sketch-video/style.md 和 engine.md。
不要参考其他项目的场景代码；这一期的画面从这一期的内容里长出来。

每个场景用 @scene 注册，函数名就是场景 id（必须和 narration.json 一致）。
时间：e.T(i, off) 第 i 句开始；e.E(i, off) 第 i 句结束；e.B(k, off) 第 k 个无对白节拍开始；e.S / e.Z 场景起止。
"""
from sketch import *


@scene
def opening(c, e):
    c.text('从这里开始', 960, 540, at=e.T(0, .2), size=72, anchor='middle')
