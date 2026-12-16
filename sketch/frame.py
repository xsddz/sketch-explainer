"""把时间轴、场景、镜头、字幕组合成一帧画面。"""
import hashlib
import importlib.util
import math
import sys

import numpy as np
import skia

from .stage import _REG
from . import canvas as _canvas
from .canvas import Ctx, grain_shader, _BLEND
from .config import H, W, project
from .motion import clamp, ease, lerp, prog
from .rough import roughen
from .style import VIGNETTE, col, font, measure

SUB_SIZE, SUB_Y, SUB_LH, SUB_MAX = 40, 1030, 54, 1560
AB = ('dissolve', 'iris', 'wipe')


class Env:
    """场景时间工具：T(i) 第 i 句开始，E(i) 第 i 句结束，B(k) 第 k 个无对白节拍开始，S/Z 场景起止。"""

    def __init__(self, s, nxt):
        self.id, self.cues, self.beats = s['id'], s['cues'], s.get('beats', [])
        self.S, self.Z, self.next = s['start'], s['end'], nxt
        self.n = len(self.cues)

    def T(self, k, off=0.0):
        return (self.cues[min(k, self.n - 1)]['start'] if self.n else self.S) + off

    def E(self, k, off=0.0):
        return (self.cues[min(k, self.n - 1)]['end'] if self.n else self.S) + off

    def D(self, k):
        return self.E(k) - self.T(k)

    def B(self, k, off=0.0):
        return (self.beats[min(k, len(self.beats) - 1)]['start'] if self.beats else self.S) + off

    def BE(self, k, off=0.0):
        return (self.beats[min(k, len(self.beats) - 1)]['end'] if self.beats else self.S) + off


def load_scenes(pdir):
    f = pdir / 'scenes.py'
    if not f.exists():
        raise SystemExit(f'缺少 {f}')
    _REG.clear()
    if str(pdir) not in sys.path:
        sys.path.insert(0, str(pdir))
    name = 'scenes_' + hashlib.md5(str(f).encode()).hexdigest()[:8]
    spec = importlib.util.spec_from_file_location(name, f)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return {s.id: s for s in _REG}


class Film:
    def __init__(self, path=None):
        self.p = project(path)
        tl = self.p.timeline
        self.duration = tl['duration']
        defs = load_scenes(self.p.dir)
        missing = [s['id'] for s in tl['scenes'] if s['id'] not in defs]
        if missing:
            raise SystemExit(f'scenes.py 里缺少这些场景：{", ".join(missing)}')
        self.items = []
        x = 0.0
        for i, s in enumerate(tl['scenes']):
            d = defs[s['id']]
            nxt = tl['scenes'][i + 1]['start'] if i + 1 < len(tl['scenes']) else self.duration
            origin = tuple(d.pos) if d.pos else (x, 0.0)
            if not d.pos:
                x += d.span
            self.items.append((d, Env(s, nxt), origin))
        self.cues = [c for s in tl['scenes'] for c in s['cues']]
        self.grain = float(self.p.style.get('grain', 0))
        self._compile_cams()
        vm = skia.Matrix.Translate(960, 518)
        vm.preScale(W * .72, H * .72)
        self._vig = skia.GradientShader.MakeRadial(
            (0, 0), 1, [skia.Color(*VIGNETTE[:3], 0), skia.Color(*VIGNETTE[:3], 0), skia.Color(*VIGNETTE[:3], int(255 * VIGNETTE[3]))],
            [0, .62, 1], skia.TileMode.kClamp, 0, vm)

    # ------------------------------------------------------------ 镜头
    def _compile_cams(self):
        kf = []
        for d, e, (ox, oy) in self.items:
            cams = list(d.cams(e)) if d.cams else []
            if not cams or cams[0]['t'] > e.S + .01:
                cams.insert(0, dict(t=e.S - .3, x=960, y=540, z=1.0, d=None, trans=d.trans, bend=None, dip=0, world=False, opts={}))
            elif d.trans and not cams[0]['trans']:
                cams[0] = {**cams[0], 'trans': d.trans}
            for k in cams:
                tr = k['trans'] or 'pan'
                dd = k['d'] if k['d'] is not None else {'fade': .85, 'cut': .001, 'dissolve': .9, 'iris': 1.0, 'wipe': .9}.get(tr, 1.3)
                wx, wy = (k['x'], k['y']) if k['world'] else (ox + k['x'], oy + k['y'])
                kf.append(dict(t=k['t'], x=wx, y=wy, z=k['z'], d=max(dd, .001), trans=tr, bend=k['bend'], dip=k['dip'], opts=k['opts']))
        kf.sort(key=lambda k: k['t'])
        kf[0].update(t=-10.0, d=.001, trans='cut')
        for i, k in enumerate(kf):
            if i == 0:
                k['from'] = dict(x=k['x'], y=k['y'], z=k['z'])
                continue
            p = kf[i - 1]
            st = self._eval(p, clamp((k['t'] - p['t']) / p['d']))
            k['from'] = dict(x=st['x'], y=st['y'], z=st['z'])
        self.kf = kf

    @staticmethod
    def _eval(k, u):
        tr = k['trans']
        if tr == 'cut' or (tr in AB and u >= 1):
            return dict(x=k['x'], y=k['y'], z=k['z'], fade=0)
        if tr in AB:
            return dict(x=k['x'], y=k['y'], z=k['z'], fade=0, ab=(tr, k['from'], u, k['opts']))
        if tr == 'fade':
            fade = ease(u * 2) if u < .5 else 1 - ease((u - .5) * 2)
            pos = k['from'] if u < .5 else k
            return dict(x=pos['x'], y=pos['y'], z=pos['z'], fade=fade)
        e = ease(u)
        f = k['from']
        cx, cy = lerp(f['x'], k['x'], e), lerp(f['y'], k['y'], e)
        if k['bend']:
            m = 2 * e * (1 - e); cx += k['bend'][0] * m; cy += k['bend'][1] * m
        cz = math.exp(lerp(math.log(f['z']), math.log(k['z']), e))
        if k['dip']:
            cz *= math.exp(math.log(k['dip']) * math.sin(math.pi * e))
        return dict(x=cx, y=cy, z=cz, fade=0)

    def camera(self, t):
        i = 0
        while i + 1 < len(self.kf) and self.kf[i + 1]['t'] <= t:
            i += 1
        k = self.kf[i]
        return self._eval(k, clamp((t - k['t']) / k['d']))

    # ------------------------------------------------------------ 绘制
    def _world(self, cv, t, cm, sink):
        cv.save()
        cv.translate(960, 540); cv.scale(cm['z'], cm['z']); cv.translate(-cm['x'], -cm['y'])
        cam = dict(x=cm['x'], y=cm['y'], z=cm['z'])
        for d, e, origin in self.items:
            if t < e.S - 1.6 or (not d.keep and t > e.next + 2.2):
                continue
            _canvas.SCENE = e.id
            d.draw(Ctx(cv, t, origin, cam, sink, active=e.S - .3 <= t < e.next), e)
        _canvas.SCENE = None
        cv.restore()

    def render(self, cv, t, subs=True):
        cv.clear(col('paper'))
        cm = self.camera(t)
        sink = []
        ab = cm.get('ab')
        if ab:
            kind, fr, u, o = ab
            self._world(cv, t, dict(fr), sink)
            cv.save()
            if kind == 'dissolve':
                cv.saveLayer(None, skia.Paint(Alphaf=ease(u)))
                cv.clear(col('paper'))
            else:
                cv.clipPath(self._mask(kind, ease(u), o), doAntiAlias=True)
                cv.drawPaint(skia.Paint(Color=col('paper')))
            self._world(cv, t, cm, sink)
            if kind == 'dissolve':
                cv.restore()
            cv.restore()
        else:
            self._world(cv, t, cm, sink)
        for it in sink:
            if it[0] == 'grade':
                _, c, op, blend = it
                cv.drawPaint(skia.Paint(Color=col(c, op), BlendMode=_BLEND[blend]))
            else:
                it[1](cv, it[2])
        if self.grain:
            cv.drawPaint(skia.Paint(Shader=grain_shader(), BlendMode=skia.BlendMode.kOverlay, Alphaf=self.grain))
        veil = max(cm.get('fade', 0), prog(t, self.duration - 1.6, 1.4))
        if veil > .002:
            cv.drawPaint(skia.Paint(Color=col('paper', veil)))
        cv.drawPaint(skia.Paint(Shader=self._vig))
        if subs:
            self._subs(cv, t)

    @staticmethod
    def _mask(kind, u, o):
        pa = skia.Path()
        if kind == 'iris':
            cx, cy = o.get('at', (960, 540))
            r = u * math.hypot(max(cx, W - cx), max(cy, H - cy)) * 1.05
            pts = [(cx + math.cos(a) * r * (1 + .03 * math.sin(a * 7)), cy + math.sin(a) * r * (1 + .03 * math.sin(a * 7)))
                   for a in np.linspace(0, 2 * math.pi, 96, endpoint=False)]
            pa.addPoly([skia.Point(*p) for p in pts], True)
            return pa
        # wipe：一道带手绘毛边的分界线扫过画面
        dr = o.get('dir', 'right')
        edge = roughen(np.array([[0.0, -100.0], [0.0, H + 100.0]]), 18) if dr in ('right', 'left') else roughen(np.array([[-100.0, 0.0], [W + 100.0, 0.0]]), 18)
        if dr == 'right':
            x = -120 + (W + 240) * u
            pts = [(-200, -200)] + [(x + p[0], p[1]) for p in edge] + [(-200, H + 200)]
        elif dr == 'left':
            x = W + 120 - (W + 240) * u
            pts = [(W + 200, -200)] + [(x + p[0], p[1]) for p in edge] + [(W + 200, H + 200)]
        elif dr == 'down':
            y = -120 + (H + 240) * u
            pts = [(-200, -200)] + [(p[0], y + p[1]) for p in edge] + [(W + 200, -200)]
        else:
            y = H + 120 - (H + 240) * u
            pts = [(-200, H + 200)] + [(p[0], y + p[1]) for p in edge] + [(W + 200, H + 200)]
        pa.addPoly([skia.Point(float(a), float(b)) for a, b in pts], True)
        return pa

    # ------------------------------------------------------------ 字幕
    @staticmethod
    def sub_lines(text):
        s = text.rstrip('，。；：、')
        if measure(s, SUB_SIZE, 'sans') <= SUB_MAX:
            return [s]
        mid, best = len(s) / 2, -1
        for i in range(1, len(s) - 1):
            if s[i] in '，。；：、？！' and (best < 0 or abs(i - mid) < abs(best - mid)):
                best = i
        if best < 0:
            best = int(mid) - 1
        return [s[:best + 1].rstrip('，；：、'), s[best + 1:]]

    def _subs(self, cv, t):
        c = Ctx(cv, t)
        for q in self.cues:
            if t < q['start'] - .05 or t > q['end'] + .25:
                continue
            op = min(prog(t, q['start'] - .05, .15), 1 - prog(t, q['end'] + .1, .15))
            lines = self.sub_lines(q['text'])
            for i, ln in enumerate(lines):
                c.text(ln, 960, SUB_Y - (len(lines) - 1 - i) * SUB_LH, instant=True, size=SUB_SIZE, font='sans',
                       anchor='middle', halo='paper', halo_w=9, op=op)

    # ------------------------------------------------------------ 音效事件
    def sfx_events(self):
        ev = []
        for d, e, _ in self.items:
            if d.sfx:
                ev.extend(d.sfx(e))
        return sorted(ev, key=lambda x: x[0])
