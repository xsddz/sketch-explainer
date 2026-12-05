"""系列风格：调色板、字体、线条默认值。这是"同一双手"在代码里的定义，改动会影响所有作品。"""
import skia

from .config import SETTINGS

C = {
    'ink': '#2b2a2e', 'red': '#d6453a', 'green': '#2e9a58', 'blue': '#3a76c4', 'yellow': '#f0b429',
    'gray': '#8f8a80', 'light': '#cfc8b8', 'paper': '#fbf8f0', 'soft': '#f1ebdd', 'white': '#fffdf8',
    'pink': '#f3c6bd', 'mint': '#cdeccf', 'sky': '#d4e4f6', 'sand': '#f6e3b4', 'rust': '#b5651d',
}
STROKE_W = 4.2      # 默认线宽
ROUGH = 1.6         # 默认手抖幅度
FILL_SHIFT = 3.5    # 填色相对线条的错位（像手涂时没对齐）
VIGNETTE = (0x6b, 0x5a, 0x3a, 0.17)

_RGB = {}


def rgb(c):
    """颜色 → (r, g, b)。接受调色板名、'#rrggbb'、或 (r, g, b) 元组。"""
    if isinstance(c, tuple):
        return c[:3]
    if c not in _RGB:
        h = C.get(c, c).lstrip('#')
        _RGB[c] = (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))
    return _RGB[c]


def col(c, a=1.0):
    r, g, b = rgb(c)
    return skia.Color(r, g, b, int(255 * max(0.0, min(1.0, a))))


def mixc(a, b, u):
    """两种颜色按比例混合，返回 (r, g, b)。"""
    ra, rb = rgb(a), rgb(b)
    return tuple(int(ra[i] + (rb[i] - ra[i]) * u) for i in range(3))


FONT_FILES = {'hand': SETTINGS['fonts'][0], 'sans': SETTINGS['fonts'][1]}
_TF, _FONT = {}, {}


def typeface(name='hand'):
    path = FONT_FILES.get(name, name)
    if path not in _TF:
        _TF[path] = skia.Typeface.MakeFromFile(path, 0)
    return _TF[path]


def font(name='hand', size=44):
    k = (name, size)
    if k not in _FONT:
        f = skia.Font(typeface(name), size)
        f.setSubpixel(True)
        f.setEdging(skia.Font.Edging.kAntiAlias)
        _FONT[k] = f
    return _FONT[k]


def measure(s, size=44, name='hand'):
    return font(name, size).measureText(s)
