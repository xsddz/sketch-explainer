"""抽帧预览，拼成一张图放到 <项目>/preview/。

  python -m sketch.preview scene <场景id> [张数]     某个场景均匀抽帧
  python -m sketch.preview scene <场景id> cues       每句话结束前各抽一帧
  python -m sketch.preview t 12.5 40 61              指定时间点（秒）
  加 --full：另外保存每一帧的原尺寸 PNG（看细节用）
  加 --bare：无字检验，隐藏字幕和全部画面文字，只看画面本身能不能讲清楚
"""
import sys

import skia

from . import canvas
from .config import H, W
from .frame import Film


def sheet(film, times, name, full=False, subs=True):
    cols = 2 if len(times) <= 4 else 3 if len(times) <= 9 else 4
    rows = (len(times) + cols - 1) // cols
    cw, ch = 640, 360
    big = skia.Surface(cols * cw, rows * ch)
    bc = big.getCanvas()
    bc.clear(skia.ColorWHITE)
    surf = skia.Surface(W, H)
    border = skia.Paint(Style=skia.Paint.kStroke_Style, Color=skia.ColorGRAY, StrokeWidth=1)
    for i, t in enumerate(times):
        film.render(surf.getCanvas(), t, subs=subs)
        img = surf.makeImageSnapshot()
        if full:
            img.save(str(film.p.preview / f'{name}_{t:.1f}.png'), skia.kPNG)
        r = skia.Rect.MakeXYWH((i % cols) * cw, (i // cols) * ch, cw, ch)
        bc.drawImageRect(img, r, skia.SamplingOptions(skia.FilterMode.kLinear, skia.MipmapMode.kLinear))
        bc.drawRect(r, border)
    out = film.p.preview / f'{name}.jpg'
    big.makeImageSnapshot().save(str(out), skia.kJPEG, 85)
    return out


def main(argv):
    full = '--full' in argv
    bare = '--bare' in argv
    argv = [a for a in argv if a not in ('--full', '--bare')]
    if bare:
        canvas.HIDE_TEXT = True
    film = Film()
    mode, rest = argv[0], argv[1:]
    if mode == 'scene':
        hit = [(d, e) for d, e, _ in film.items if e.id == rest[0]]
        if not hit:
            raise SystemExit(f'没有这个场景：{rest[0]}\n可选：{" ".join(e.id for _, e, _ in film.items)}')
        e = hit[0][1]
        if len(rest) > 1 and rest[1] == 'cues':
            times = [c['end'] - .05 for c in e.cues]
        else:
            n = int(rest[1]) if len(rest) > 1 else 8
            a, b = e.S + .3, e.next - .2
            times = [a + (b - a) * (i + 1) / (n + 1) for i in range(n)]
        name = rest[0]
    elif mode == 't':
        times, name = [float(x) for x in rest], 'times'
    else:
        raise SystemExit(__doc__)
    if bare:
        name += '_无字'
    out = sheet(film, times, name, full, subs=not bare)
    print(out, ' '.join(f'{t:.1f}' for t in times))


if __name__ == '__main__':
    main(sys.argv[1:])
