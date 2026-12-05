"""生成全部内置音效和背景音乐的试听文件。  python -m sketch.audition [输出目录]"""
import sys
from pathlib import Path

import numpy as np
import soundfile as sf

from .music import compose
from .sounds import BUILTIN, SR, make


def main():
    out = Path(sys.argv[1] if len(sys.argv) > 1 else '试听')
    out.mkdir(parents=True, exist_ok=True)
    gap = np.zeros(int(.6 * SR), np.float32)
    allfx = []
    for name in BUILTIN:
        x = make(name)
        sf.write(out / f'音效_{name}.wav', x, SR)
        allfx += [x * .8, gap]
    sf.write(out / '音效_全部连播.wav', np.concatenate(allfx), SR)
    for style in ('musicbox', 'kalimba', 'pad'):
        sf.write(out / f'音乐_{style}.wav', compose(40, style=style) * .8, SR)
    print(f'已生成 {len(BUILTIN)} 个音效、3 段音乐 → {out.resolve()}')
    print('音效顺序：' + ' '.join(BUILTIN))


if __name__ == '__main__':
    main()
