"""成品检查：文件、时长、画面规格、音轨、完整解码、不当措辞（字幕 + 画面上出现过的全部文字）。"""
import json
import re
import subprocess
import sys

from .config import FF, SETTINGS, project


def screen_texts(p):
    """收集画面上出现过的所有文字。新引擎：快速"空跑"一遍时间轴（只记录、不真正画像素）；旧引擎：读文字缓存。"""
    if (p.dir / 'scenes.py').exists():
        import skia
        from . import canvas
        from .frame import Film
        film = Film()
        canvas.TEXTS.clear()
        rec = skia.PictureRecorder()
        t = 0.0
        while t < film.duration:
            cv = rec.beginRecording(skia.Rect(1920, 1080))
            film.render(cv, t, subs=False)
            rec.finishRecordingAsPicture()
            t += .5
        return sorted(canvas.TEXTS)
    tc = p.build / 'textcache.json'
    if tc.exists():
        return ['|'.join(k.split('|')[2:]) for k in json.loads(tc.read_text('utf-8'))]
    return []


def main():
    p = project()
    tl = p.timeline
    silent, srt, dubbed = p.out / f'{p.name}.mp4', p.out / f'{p.name}.srt', p.out / f'{p.name}_配音.mp4'
    problems = 0

    def ok(m): print('✅ ' + m)

    def bad(m):
        nonlocal problems
        problems += 1
        print('❌ ' + m)

    for f, n in ((silent, '无声视频'), (srt, '字幕'), (dubbed, '配音成品')):
        ok(f'{n}：{f.relative_to(p.dir.parent.parent)}') if f.exists() else bad(f'缺少{n}：{f}')
    target = dubbed if dubbed.exists() else silent if silent.exists() else None
    if target:
        info = subprocess.run([FF, '-hide_banner', '-i', str(target)], capture_output=True, text=True).stderr
        m = re.search(r'Duration: (\d+):(\d+):([\d.]+)', info)
        dur = int(m[1]) * 3600 + int(m[2]) * 60 + float(m[3]) if m else 0
        v = re.search(r'Video: .*?(\d{3,4})x(\d{3,4}).*?([\d.]+) fps', info)
        a = re.search(r'Audio: (\w+)', info)
        fmt = lambda s: f'{int(s // 60)} 分 {round(s % 60)} 秒'
        ok(f"时长 {fmt(dur)}（时间轴 {fmt(tl['duration'])}）") if abs(dur - tl['duration']) < 2 else bad(f"时长 {fmt(dur)} 与时间轴 {fmt(tl['duration'])} 不符")
        ok(f'画面 {v[1]}×{v[2]}，{v[3]} fps') if v and v[1] == '1920' and v[2] == '1080' else bad('画面规格异常')
        if target == dubbed:
            ok(f'音轨 {a[1]}') if a else bad('配音成品没有音轨')
        dec = subprocess.run([FF, '-v', 'error', '-i', str(target), '-f', 'null', '-'], capture_output=True, text=True)
        ok('完整解码无错误') if dec.returncode == 0 and not dec.stderr.strip() else bad('解码出错：' + dec.stderr[:300])
    words = SETTINGS.get('bannedWords', [])
    texts = [('字幕', c['text']) for s in tl['scenes'] for c in s['cues']] + [('画面', s) for s in screen_texts(p)]
    hits = [(k, s) for k, s in texts if any(w in s for w in words)]
    if hits:
        print(f'⚠️  发现 {len(hits)} 处可能不当的措辞（config.json 的 bannedWords）：')
        for k, s in hits[:20]:
            print(f'     [{k}] {s}')
    else:
        ok('未发现不当措辞')
    print(f'\n共 {problems} 个问题' if problems else '\n检查通过')
    sys.exit(1 if problems else 0)


if __name__ == '__main__':
    main()
