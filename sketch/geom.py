"""形状（局部坐标）。每个形状是一个字典：{'pts': N×2 数组, 以及可选的样式}。

样式键：
  fill       填色（调色板名或 '#rrggbb'）       fop       填色透明度
  fstyle     填色方式：'flat' 平涂（默认）| 'hatch' 排线 | 'crayon' 蜡笔颗粒 | 'wash' 水彩晕染
  hatch      排线参数 {'angle': 35, 'gap': 14, 'w': 5}
  color      线色        w   线宽        rough  手抖幅度（0 为不抖）
  no_stroke  不画线      no_shift  填色不错位      dash  虚线，如 (16, 12)      op  线条透明度
  closed     是否闭合（决定填色用哪条轮廓）
"""
import math
import re

import numpy as np


def S(pts, **o):
    return dict(pts=np.asarray(pts, dtype=float), **o)


def L(x1, y1, x2, y2, **o):
    return S([[x1, y1], [x2, y2]], **o)


def poly(pts, **o):
    return S(pts, **o)


def closed(pts, **o):
    pts = list(pts)
    return S(pts + [pts[0]], closed=True, **o)


def circ(cx, cy, rx, ry=None, a0=-100, sweep=372, spiral=.035, **o):
    """手绘的圆/椭圆：从 a0 度开始画 sweep 度，略微超过一圈，末端微微外旋，像真的用笔画的。"""
    ry = rx if ry is None else ry
    a0r, sw = math.radians(a0), math.radians(sweep)
    n = max(18, round((rx + ry) * sw / 9))
    i = np.arange(n + 1)
    a = a0r + sw * i / n
    k = 1 + spiral * i / n
    o.setdefault('closed', bool(o.get('fill')))
    return S(np.stack([cx + np.cos(a) * rx * k, cy + np.sin(a) * ry * k], 1), **o)


def dot(cx, cy, r=4, color='ink', **o):
    return circ(cx, cy, r, r, fill=color, color=color, w=1, sweep=360, spiral=0, rough=0, **o)


def arc(cx, cy, r, a0, a1, ry=None, **o):
    ry = r if ry is None else ry
    n = max(6, round(abs(a1 - a0) * max(r, ry) / 500))
    a = np.radians(np.linspace(a0, a1, n + 1))
    return S(np.stack([cx + np.cos(a) * r, cy + np.sin(a) * ry], 1), **o)


def rect(x, y, w, h, r=0, **o):
    if not r:
        return S([[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y + 2]], closed=True, **o)
    return path(f'M{x + r} {y} H{x + w - r} Q{x + w} {y} {x + w} {y + r} V{y + h - r} Q{x + w} {y + h} {x + w - r} {y + h} '
                f'H{x + r} Q{x} {y + h} {x} {y + h - r} V{y + r} Q{x} {y} {x + r} {y + 1} Z', **o)[0]


_TOK = re.compile(r'[MLHVQCSTAZmlhvqcstaz]|-?\d*\.?\d+(?:e-?\d+)?')


def path(d, **o):
    """SVG 路径（M L H V Q C S T A Z，大写绝对、小写相对）→ 形状列表（每个子路径一个）。"""
    tk = _TOK.findall(d)
    out, cur = [], None
    x = y = sx = sy = 0.0
    cmd, i = 'M', 0
    lc = None   # 上一个控制点（S/T 用）

    def num():
        nonlocal i
        i += 1
        return float(tk[i - 1])

    while i < len(tk):
        if tk[i].isalpha():
            cmd = tk[i]; i += 1
        rel, C0 = cmd.islower(), cmd.upper()
        ox, oy = (x, y) if rel else (0.0, 0.0)
        if C0 == 'M':
            x, y = ox + num(), oy + num(); sx, sy = x, y
            cur = [[x, y]]; out.append([cur, False]); cmd = 'l' if rel else 'L'; lc = None
        elif C0 == 'L':
            x, y = ox + num(), oy + num(); cur.append([x, y]); lc = None
        elif C0 == 'H':
            x = (x if rel else 0) + num(); cur.append([x, y]); lc = None
        elif C0 == 'V':
            y = (y if rel else 0) + num(); cur.append([x, y]); lc = None
        elif C0 in 'QT':
            if C0 == 'Q':
                x1, y1 = ox + num(), oy + num()
            else:
                x1, y1 = (2 * x - lc[0], 2 * y - lc[1]) if lc else (x, y)
            x2, y2 = ox + num(), oy + num()
            n = max(6, round(math.hypot(x2 - x, y2 - y) / 8))
            for k in range(1, n + 1):
                t = k / n; u = 1 - t
                cur.append([u * u * x + 2 * u * t * x1 + t * t * x2, u * u * y + 2 * u * t * y1 + t * t * y2])
            lc = (x1, y1); x, y = x2, y2
        elif C0 in 'CS':
            if C0 == 'C':
                x1, y1 = ox + num(), oy + num()
            else:
                x1, y1 = (2 * x - lc[0], 2 * y - lc[1]) if lc else (x, y)
            x2, y2, x3, y3 = ox + num(), oy + num(), ox + num(), oy + num()
            n = max(8, round(math.hypot(x3 - x, y3 - y) / 7))
            for k in range(1, n + 1):
                t = k / n; u = 1 - t
                cur.append([u ** 3 * x + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t ** 3 * x3,
                            u ** 3 * y + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t ** 3 * y3])
            lc = (x2, y2); x, y = x3, y3
        elif C0 == 'A':
            rx, ry, phi, large, sweep = abs(num()), abs(num()), num(), num(), num()
            x2, y2 = ox + num(), oy + num()
            cur.extend(_arc_pts(x, y, rx, ry, phi, large, sweep, x2, y2)); x, y = x2, y2; lc = None
        elif C0 == 'Z':
            cur.append([sx, sy]); out[-1][1] = True; x, y = sx, sy; lc = None
        else:
            i += 1
    return [S(p, closed=c, **o) for p, c in out]


def _arc_pts(x1, y1, rx, ry, phi, large, sweep, x2, y2):
    """SVG 椭圆弧（端点参数）→ 折线点。"""
    if rx == 0 or ry == 0:
        return [[x2, y2]]
    p = math.radians(phi); cp, sp = math.cos(p), math.sin(p)
    dx, dy = (x1 - x2) / 2, (y1 - y2) / 2
    x1p, y1p = cp * dx + sp * dy, -sp * dx + cp * dy
    lam = x1p ** 2 / rx ** 2 + y1p ** 2 / ry ** 2
    if lam > 1:
        rx, ry = rx * math.sqrt(lam), ry * math.sqrt(lam)
    num = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p
    den = rx * rx * y1p * y1p + ry * ry * x1p * x1p
    co = math.sqrt(max(0, num / den)) * (-1 if large == sweep else 1)
    cxp, cyp = co * rx * y1p / ry, -co * ry * x1p / rx
    cx, cy = cp * cxp - sp * cyp + (x1 + x2) / 2, sp * cxp + cp * cyp + (y1 + y2) / 2
    ang = lambda ux, uy, vx, vy: math.atan2(ux * vy - uy * vx, ux * vx + uy * vy)
    t1 = ang(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry)
    dt = ang((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry)
    if not sweep and dt > 0:
        dt -= 2 * math.pi
    elif sweep and dt < 0:
        dt += 2 * math.pi
    n = max(6, int(abs(dt) * max(rx, ry) / 8))
    out = []
    for k in range(1, n + 1):
        t = t1 + dt * k / n
        out.append([cx + rx * math.cos(t) * cp - ry * math.sin(t) * sp, cy + rx * math.cos(t) * sp + ry * math.sin(t) * cp])
    return out


def arrow(x1, y1, x2, y2, head=22, bend=0, **o):
    a = math.atan2(y2 - y1, x2 - x1); sp = .45
    mx = (x1 + x2) / 2 + bend * math.cos(a + math.pi / 2)
    my = (y1 + y2) / 2 + bend * math.sin(a + math.pi / 2)
    body = path(f'M{x1} {y1} Q{mx} {my} {x2} {y2}', **o)[0] if bend else L(x1, y1, x2, y2, **o)
    pa = math.atan2(y2 - my, x2 - mx) if bend else a
    return [body, poly([[x2 - head * math.cos(pa - sp), y2 - head * math.sin(pa - sp)], [x2, y2],
                        [x2 - head * math.cos(pa + sp), y2 - head * math.sin(pa + sp)]], **o)]


def flat(shapes):
    out = []
    for s in shapes if isinstance(shapes, (list, tuple)) else [shapes]:
        if isinstance(s, (list, tuple)):
            out.extend(flat(s))
        elif s is not None:
            out.append(s)
    return out


def tf(shapes, dx=0, dy=0, s=1, rot=0, sx=None, sy=None):
    """把形状整体缩放（可分别指定 sx/sy）、旋转（度）、平移。"""
    c, si = math.cos(math.radians(rot)), math.sin(math.radians(rot))
    kx, ky = (sx if sx is not None else s), (sy if sy is not None else s)
    out = []
    for sh in flat(shapes):
        p = sh['pts'] * [kx, ky]
        p = np.stack([dx + p[:, 0] * c - p[:, 1] * si, dy + p[:, 0] * si + p[:, 1] * c], 1)
        out.append({**sh, 'pts': p})
    return out


def bbox(shapes):
    ps = np.concatenate([s['pts'] for s in flat(shapes)])
    return float(ps[:, 0].min()), float(ps[:, 1].min()), float(ps[:, 0].max()), float(ps[:, 1].max())


def axes(x, y, w, h, **o):
    """坐标轴：返回 (形状列表, map)，map(u, v) 把 [0,1]² 映射到局部坐标。"""
    m = lambda u, v: (x + u * w, y + h - v * h)
    return arrow(x, y + h, x + w + 30, y + h, head=18, **o) + arrow(x, y + h, x, y - 30, head=18, **o), m


def curve(m, fn, u0=0.0, u1=1.0, n=120, **o):
    u = np.linspace(u0, u1, n + 1)
    return S([m(a, fn(a)) for a in u], **o)


def blob(cx, cy, rx, ry=None, seed=1, wobble=.12, n=72, **o):
    """不规则的闭合色块（云、水洼、晕染底色……）。同一个 seed 永远得到同一个形状。"""
    ry = rx if ry is None else ry
    r = np.random.default_rng(seed)
    k = r.uniform(.5, 1.5, 4); ph = r.uniform(0, 2 * math.pi, 4)
    a = np.linspace(0, 2 * math.pi, n, endpoint=False)
    m = 1 + wobble * (np.sin(2 * a * k[0] + ph[0]) * .5 + np.sin(3 * a + ph[1]) * .3 + np.sin(5 * a + ph[2]) * .2)
    pts = np.stack([cx + np.cos(a) * rx * m, cy + np.sin(a) * ry * m], 1)
    o.setdefault('no_shift', True)
    return closed(pts, **o)
