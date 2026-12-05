"""场景注册与镜头关键帧。

    @scene(cams=lambda e: [cam(e.S - .2, 960, 540), cam(e.T(3), 1400, 560, z=1.4)],
           sfx=lambda e: [sfx(e.T(2, .3), 'whoosh')])
    def chase(c, e):
        ...

场景 id 默认取函数名，必须和 narration.json 里的场景 id 一致。
"""
_REG = []


class Scene:
    def __init__(self, id, draw, cams=None, pos=None, span=2200, keep=False, sfx=None, trans=None):
        self.id, self.draw, self.cams, self.pos, self.span = id, draw, cams, pos, span
        self.keep, self.sfx, self.trans = keep, sfx, trans


def scene(_fn=None, *, id=None, cams=None, pos=None, span=2200, keep=False, sfx=None, trans=None):
    """注册一个场景。
    cams  镜头关键帧函数 e -> [cam(...), ...]（坐标相对场景原点）；不写则镜头居中对准场景原点处的 1920×1080 画面
    pos   场景原点在世界坐标中的位置 (wx, wy)；不写则按顺序沿 x 轴排开，每个场景占 span 宽
    keep  场景结束后仍留在世界里（镜头回来还能看到）
    sfx   音效函数 e -> [sfx(时刻, 名称, ...), ...]
    trans 进入这个场景的默认转场（见 cam 的 trans）"""
    def deco(fn):
        _REG.append(Scene(id or fn.__name__, fn, cams, pos, span, keep, sfx, trans))
        return fn
    return deco(_fn) if _fn else deco


def cam(t, x=960, y=540, z=1.0, d=None, trans=None, bend=None, dip=0, world=False, **opts):
    """镜头关键帧：在时刻 t 开始，用 d 秒移动到 (x, y)（相对场景原点；world=True 时为世界坐标），缩放 z。
    trans：'pan' 移动（默认）| 'cut' 硬切 | 'fade' 经纸面溶切 | 'dissolve' 两个画面交叠 |
           'iris' 圆形展开（opts: at=(sx, sy) 屏幕坐标中心）| 'wipe' 手绘边缘擦除（opts: dir='right'|'left'|'down'|'up'）
    bend=(dx, dy) 弧线路径；dip<1 长距离移动时中途轻微拉远。"""
    return dict(t=t, x=x, y=y, z=z, d=d, trans=trans, bend=bend, dip=dip, world=world, opts=opts)


def sfx(t, name, **opts):
    """音效事件：name 为内置音效名（见 sketch/sounds.py）或项目里的音频文件路径；opts 如 vol、pitch、dur。"""
    return (t, name, opts)
