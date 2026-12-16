"""绘制上下文：每一帧、每个场景一个。所有坐标都是"当前原点"下的局部坐标（c.at() 可移动原点）。

  c.draw(形状, at=, dur=, ...)    逐笔画出线条，填色随后跟上
  c.text(文字, x, y, at=, ...)    手写字从左到右显现
  with c.layer(op=, blur=, blend=, clip=, shadow=):   整组透明、模糊、混合模式、遮罩、投影
  c.grade(颜色, op=, blend=)       给整个画面叠一层色调（清晨、黄昏、夜晚、回忆……）
  c.screen(fn)                     在屏幕坐标里画东西（不随镜头移动），fn(cv, t)
  c.raw(fn)                        直接使用 Skia 画布：fn(cv)，坐标为当前原点
"""
import math
from contextlib import contextmanager

import numpy as np
import skia

from .geom import flat
from .motion import clamp, ease, prog
from .rough import cumlen, cut, roughen
from .style import FILL_SHIFT, ROUGH, STROKE_W, col
from .style import font as _font

TEXTS = set()   # 本进程画过的所有文字（成品检查扫描不当措辞用）
SCENE_TEXTS = {}   # 场景 id → 该场景画过的文字（统计画面文字量用）
SCENE = None       # 当前正在绘制的场景 id（frame.py 设置）
HIDE_TEXT = False  # 为 True 时不画任何画面文字（无字检验用）
_PREP = {}
_BLEND = {k: getattr(skia.BlendMode, 'k' + v) for k, v in {
    'multiply': 'Multiply', 'screen': 'Screen', 'overlay': 'Overlay', 'darken': 'Darken', 'lighten': 'Lighten',
    'plus': 'Plus', 'soft': 'SoftLight', 'hard': 'HardLight', 'color': 'Color', 'normal': 'SrcOver'}.items()}
_GRAIN = None
_SPECK = {}


def _tile(shader, size=512):
    """把程序噪声预先画成一张可平铺的贴图：每帧直接贴图，比逐像素计算噪声快得多。"""
    surf = skia.Surface(size, size)
    surf.getCanvas().drawPaint(skia.Paint(Shader=shader))
    img = surf.makeImageSnapshot()
    return img.makeShader(skia.TileMode.kRepeat, skia.TileMode.kRepeat, skia.SamplingOptions())


def grain_shader():
    """细颗粒噪声（用 overlay 混合时不改变整体明暗）。"""
    global _GRAIN
    if _GRAIN is None:
        _GRAIN = _tile(skia.PerlinNoiseShader.MakeFractalNoise(.9, .9, 3, 7, skia.ISize(512, 512)))
    return _GRAIN


def speck_paint(color='paper', density=.5, a=1.0):
    """蜡笔留白：用噪声生成零星的纸色斑点，像蜡笔在粗糙纸面上没涂满。"""
    from .style import rgb
    key = (color, round(density, 2))
    if key not in _SPECK:
        r, g, b = (v / 255 for v in rgb(color))
        k = 6.0
        # 输出颜色固定为纸色，透明度 = k * 噪声 - 偏移（噪声越高越透出纸色）
        m = [0, 0, 0, 0, r, 0, 0, 0, 0, g, 0, 0, 0, 0, b, k, 0, 0, 0, -(k * (1 - density * .5) - 1.6)]
        _SPECK[key] = (_tile(skia.PerlinNoiseShader.MakeTurbulence(.55, .55, 2, 11, skia.ISize(512, 512))), skia.ColorFilters.Matrix(m))
    sh, cf = _SPECK[key]
    return skia.Paint(Shader=sh, ColorFilter=cf, Alphaf=clamp(a))


def skpath(p, close=False):
    pa = skia.Path()
    pa.addPoly([skia.Point(float(a), float(b)) for a, b in p], close)
    return pa


def prepared(p, amp):
    key = (p.tobytes(), amp)
    hit = _PREP.get(key)
    if hit is None:
        q = roughen(p, amp)
        cs = cumlen(q)
        hit = (q, cs, float(cs[-1]))
        if len(_PREP) > 60000:
            _PREP.clear()
        _PREP[key] = hit
    return hit


def shapes_path(shapes):
    pa = skia.Path()
    for sh in flat(shapes):
        pa.addPath(skpath(sh['pts'], True))
    return pa


class Ctx:
    def __init__(self, cv, t, origin=(0.0, 0.0), cam=None, sink=None, active=True):
        self.cv, self.t = cv, t
        self.active = active   # 当前时刻是否处于本场景的时间段内（grade/screen 只在此时生效）
        self.base = origin
        self.ox, self.oy = origin
        self.cam = cam
        self.sink = sink if sink is not None else []
        self._sp = skia.Paint(AntiAlias=True, Style=skia.Paint.kStroke_Style,
                              StrokeCap=skia.Paint.kRound_Cap, StrokeJoin=skia.Paint.kRound_Join)
        self._fp = skia.Paint(AntiAlias=True)

    # ------------------------------------------------------------ 位置与可见性
    def at(self, dx=0, dy=0):
        self.ox, self.oy = self.base[0] + dx, self.base[1] + dy
        return self

    def world(self):
        self.ox = self.oy = 0.0
        return self

    def visible(self, x0, y0, x1, y1):
        c = self.cam
        if not c:
            return True
        z = c['z']
        return ((x1 - c['x']) * z + 960 > -60 and (x0 - c['x']) * z + 960 < 1980 and
                (y1 - c['y']) * z + 540 > -60 and (y0 - c['y']) * z + 540 < 1140)

    def alpha(self, at=0, op=1, out=None, out_dur=.5, fade_in=None):
        a = op
        if out is not None:
            a *= 1 - prog(self.t, out, out_dur)
        if fade_in:
            a *= prog(self.t, at, fade_in)
        return a

    # ------------------------------------------------------------ 画线与填色
    def draw(self, shapes, at=0, dur=None, x=0, y=0, s=1, sx=None, sy=None, rot=0, color=None, w=None,
             out=None, out_dur=.5, op=1, instant=False, fade_in=None, rough=None, fill_delay=.7, together=False):
        """逐笔画出一组形状。
        at/dur 开始时间与画完用时（默认按总长度估算）；x/y/s/sx/sy/rot 摆放（rot 单位为度，绕局部原点）；
        color/w 默认线色线宽；out 开始淡出的时间；instant 直接画完；together 所有笔画同时进行。"""
        t = self.t
        if t < at:
            return
        a = self.alpha(at, op, out, out_dur, fade_in)
        if a <= .002:
            return
        lst = flat(shapes)
        if not lst:
            return
        amp0 = ROUGH if rough is None else rough
        rs = [(sh, *prepared(sh['pts'], sh.get('rough', amp0))) for sh in lst]
        kx, ky = (sx if sx is not None else s), (sy if sy is not None else s)
        if self.cam:
            x0 = min(float(r[1][:, 0].min()) for r in rs); x1 = max(float(r[1][:, 0].max()) for r in rs)
            y0 = min(float(r[1][:, 1].min()) for r in rs); y1 = max(float(r[1][:, 1].max()) for r in rs)
            gx, gy = self.ox + x, self.oy + y
            if rot:
                rr = max(abs(x0), abs(x1), abs(y0), abs(y1)) * max(abs(kx), abs(ky)) + 20
                vis = self.visible(gx - rr, gy - rr, gx + rr, gy + rr)
            else:
                xs = sorted([x0 * kx, x1 * kx]); ys = sorted([y0 * ky, y1 * ky])
                vis = self.visible(gx + xs[0] - 20, gy + ys[0] - 20, gx + xs[1] + 20, gy + ys[1] + 20)
            if not vis:
                return
        total = sum(r[3] for r in rs) or 1.0
        if dur is None:
            dur = clamp(total / 900, .35, 2.2)
        pr = 1.0 if instant else ease(prog(t, at, dur))
        fa = 1.0 if instant else prog(t, at + dur * fill_delay, .4)
        cv = self.cv
        cv.save()
        cv.translate(self.ox + x, self.oy + y)
        if rot:
            cv.rotate(rot)
        if kx != 1 or ky != 1:
            cv.scale(kx, ky)
        if fa > 0:
            for sh, q, cs, ln in rs:
                if sh.get('fill'):
                    self._fill(sh, q, fa, a)
        budget = pr * total
        sp = self._sp
        dc, dw = color or 'ink', STROKE_W if w is None else w
        for sh, q, cs, ln in rs:
            if together:
                part = q if pr >= 1 else cut(q, cs, pr * ln)
            else:
                if budget <= 0:
                    break
                part = q if budget >= ln else cut(q, cs, budget)
                budget -= ln
            if sh.get('no_stroke') or len(part) < 2:
                continue
            sp.setColor(col(sh.get('color', dc), a * sh.get('op', 1)))
            sp.setStrokeWidth(sh.get('w', dw))
            if sh.get('dash'):
                p2 = skia.Paint(sp); p2.setPathEffect(skia.DashPathEffect.Make(list(sh['dash']), 0))
                cv.drawPath(skpath(part), p2)
            else:
                cv.drawPath(skpath(part), sp)
        cv.restore()

    def _fill(self, sh, q, fa, a):
        cv, fp = self.cv, self._fp
        pts = q if sh.get('closed') else sh['pts']
        off = 0 if sh.get('no_shift') else FILL_SHIFT
        pa = skpath(pts + [off, off * .7] if off else pts, True)
        style = sh.get('fstyle', 'flat')
        fop = sh.get('fop', 1)
        c = sh['fill']
        if style == 'hatch':
            h = {'angle': 35, 'gap': 14, 'w': 5, **sh.get('hatch', {})}
            b = pa.getBounds()
            cx, cy, r = b.centerX(), b.centerY(), math.hypot(b.width(), b.height()) / 2 + 10
            ang = math.radians(h['angle']); ca, sa = math.cos(ang), math.sin(ang)
            n = int(2 * r / h['gap']) + 1
            show = math.ceil(n * fa)
            cv.save(); cv.clipPath(pa, doAntiAlias=True)
            sp = skia.Paint(AntiAlias=True, Style=skia.Paint.kStroke_Style, StrokeCap=skia.Paint.kRound_Cap,
                            StrokeWidth=h['w'], Color=col(c, a * fop * .9))
            for i in range(show):
                d = -r + i * h['gap']
                p0 = (cx + d * sa - r * ca, cy - d * ca - r * sa)
                p1 = (cx + d * sa + r * ca, cy - d * ca + r * sa)
                line = roughen(np.array([p0, p1]), 2.2)
                cv.drawPath(skpath(line), sp)
            cv.restore()
            return
        if style == 'wash':
            soft = sh.get('soft', 6)
            k = a * fop * fa
            # 水彩：半透明的底色 + 颜料在边缘沉积的深色边 + 纸面颗粒
            cv.drawPath(pa, skia.Paint(AntiAlias=True, Color=col(c, .55 * k),
                                       MaskFilter=skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, soft)))
            cv.drawPath(pa, skia.Paint(AntiAlias=True, Style=skia.Paint.kStroke_Style, StrokeWidth=5, Color=col(c, .35 * k),
                                       MaskFilter=skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, 2.5)))
            self._grain(pa, .5 * k)
            return
        fp.setColor(col(c, a * fop * fa))
        cv.drawPath(pa, fp)
        if style == 'crayon':
            cv.save(); cv.clipPath(pa, doAntiAlias=True)
            cv.drawPaint(speck_paint('paper', sh.get('grain', .5), fa * a))
            cv.restore()
            self._grain(pa, .35 * fa * a)

    def _grain(self, pa, amount):
        cv = self.cv
        cv.save(); cv.clipPath(pa, doAntiAlias=True)
        cv.drawPaint(skia.Paint(Shader=grain_shader(), BlendMode=skia.BlendMode.kOverlay, Alphaf=clamp(amount)))
        cv.restore()

    # ------------------------------------------------------------ 文字
    def text(self, s, x, y, at=0, size=44, anchor='start', color='ink', font='hand', out=None, out_dur=.5, op=1,
             dur=None, instant=False, halo=None, halo_w=10, rot=0, fade_in=None):
        """手写字。y 是基线；anchor = 'start' | 'middle' | 'end'；文字从左到右显现（instant 直接出现）。"""
        t = self.t
        if t < at:
            return 0
        TEXTS.add(s)
        if SCENE is not None:
            SCENE_TEXTS.setdefault(SCENE, set()).add(s)
        if HIDE_TEXT:
            return 0
        a = self.alpha(at, op, out, out_dur, fade_in)
        if a <= .002:
            return 0
        f = _font(font, size)
        w = f.measureText(s)
        x0 = x - w / 2 if anchor == 'middle' else x - w if anchor == 'end' else x
        if not rot and not self.visible(self.ox + x0 - 20, self.oy + y - size * 1.3, self.ox + x0 + w + 20, self.oy + y + size * .5):
            return w
        pr = 1.0 if instant else prog(t, at, dur if dur else clamp(len(s) * .075, .35, 1.8))
        cv = self.cv
        cv.save()
        cv.translate(self.ox, self.oy)
        if rot:
            cv.rotate(rot, x, y)
        if pr < 1:
            cv.clipRect(skia.Rect.MakeXYWH(x0 - 12, y - size * 1.2, (w + 24) * pr, size * 1.7))
        blob = skia.TextBlob(s, f)
        if halo:
            cv.drawTextBlob(blob, x0, y, skia.Paint(AntiAlias=True, Color=col(halo, a), Style=skia.Paint.kStroke_Style,
                                                    StrokeWidth=halo_w, StrokeJoin=skia.Paint.kRound_Join))
        cv.drawTextBlob(blob, x0, y, skia.Paint(AntiAlias=True, Color=col(color, a)))
        cv.restore()
        return w

    def text_row(self, parts, x, y, size=44, font='hand', gap=None, anchor='start', at=0, each=None, **o):
        """一行多色文字：parts = [(文字, 颜色), ...]，依次写出。返回总宽度。"""
        gap = size * .25 if gap is None else gap
        ws = [_font(font, size).measureText(p[0]) for p in parts]
        total = sum(ws) + gap * (len(parts) - 1)
        cx = x - total / 2 if anchor == 'middle' else x
        for (s, c, *extra), w in zip(parts, ws):
            ex = extra[0] if extra else {}
            d = each if each is not None else clamp(len(s) * .075, .3, 1.4)
            t0 = ex.get('at', at)
            self.text(s, cx, y, at=t0, size=size, font=font, color=c, dur=d, **{**o, **{k: v for k, v in ex.items() if k != 'at'}})
            at = t0 + d
            cx += w + gap
        return total

    # ------------------------------------------------------------ 图层与特效
    @contextmanager
    def layer(self, op=1, blur=0, blend=None, clip=None, shadow=None, at=0, out=None, out_dur=.5, fade_in=None, bounds=None):
        """把一组绘制作为整体处理：
        op 整组透明度；blur 模糊半径；blend 混合模式（multiply/screen/overlay/soft/...）；
        clip 遮罩形状（局部坐标）；shadow 投影 dict(dx, dy, blur, color, op)；
        bounds=(x0, y0, x1, y1) 这组内容的大致范围（局部坐标）。用模糊或投影时建议填写，能明显加快渲染。"""
        a = self.alpha(at, op, out, out_dur, fade_in) if self.t >= at else 0.0
        paint = skia.Paint(Alphaf=clamp(a))
        filt = None
        if blur:
            filt = skia.ImageFilters.Blur(blur, blur)
        if shadow:
            sd = {'dx': 6, 'dy': 8, 'blur': 8, 'color': 'ink', 'op': .25, **shadow}
            filt = skia.ImageFilters.DropShadow(sd['dx'], sd['dy'], sd['blur'], sd['blur'], col(sd['color'], sd['op']), filt)
        if filt:
            paint.setImageFilter(filt)
        if blend:
            paint.setBlendMode(_BLEND[blend])
        cv = self.cv
        need_layer = a < .999 or filt is not None or bool(blend)
        if need_layer:
            rect = None
            if bounds is not None:
                pad = (blur or 0) * 3 + (max(abs(sd['dx']), abs(sd['dy'])) + sd['blur'] * 3 if shadow else 0)
                x0, y0, x1, y1 = bounds
                rect = skia.Rect.MakeLTRB(self.ox + x0 - pad, self.oy + y0 - pad, self.ox + x1 + pad, self.oy + y1 + pad)
            cv.saveLayer(rect, paint)
        else:
            cv.save()
        if clip is not None:
            pa = shapes_path(clip)
            pa.offset(self.ox, self.oy)
            cv.clipPath(pa, doAntiAlias=True)
        try:
            yield self
        finally:
            cv.restore()

    def grade(self, color, op=.2, blend='multiply'):
        """给整个画面叠一层色调（屏幕空间，不随镜头移动）。"""
        if op > .002 and self.active:
            self.sink.append(('grade', color, op, blend))

    def screen(self, fn):
        """在屏幕坐标里绘制（不随镜头移动），fn(cv, t)。"""
        if self.active:
            self.sink.append(('fn', fn, self.t))

    def raw(self, fn):
        """直接使用 Skia 画布：fn(cv)，坐标原点为当前原点。"""
        cv = self.cv
        cv.save(); cv.translate(self.ox, self.oy)
        fn(cv)
        cv.restore()
