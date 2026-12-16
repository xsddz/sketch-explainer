"""成品检查：文件、时长、画面规格、音轨、完整解码、画面文字量、不当措辞（字幕 + 画面上出现过的全部文字）。

  python -m sketch.check            成品检查
  python -m sketch.check --texts    只统计画面文字（不需要先渲染，画画面时随时用）
"""
import re
import subprocess
import sys

from .config import FF, SETTINGS, project

TEXT_RATE = 6   # 每分钟超过这么多条不同的画面文字时提醒（只提醒，不算问题）


def scan_texts():
    """快速"空跑"一遍时间轴（只记录、不真正画像素），收集画面上出现过的文字。返回 (全部文字, {场景: 文字集合}, film)。"""
    import skia
    from . import canvas
    from .frame import Film
    film = Film()
    canvas.TEXTS.clear()
    canvas.SCENE_TEXTS.clear()
    rec = skia.PictureRecorder()
    t = 0.0
    while t < film.duration:
        cv = rec.beginRecording(skia.Rect(1920, 1080))
        film.render(cv, t, subs=False)
        rec.finishRecordingAsPicture()
        t += .5
    return sorted(canvas.TEXTS), {k: set(v) for k, v in canvas.SCENE_TEXTS.items()}, film


def text_report(per_scene, film):
    """按场景打印画面文字条数，返回偏多的场景数。"""
    heavy = 0
    print('画面文字（不含字幕，同一句只计一次）：')
    for _, e, _ in film.items:
        n = len(per_scene.get(e.id, ()))
        mins = max((e.next - e.S) / 60, .1)
        rate = n / mins
        flag = rate > TEXT_RATE
        heavy += flag
        sample = '、'.join(sorted(per_scene.get(e.id, ()), key=len)[:4])
        print(f"  {'⚠️ ' if flag else '   '}{e.id}：{n} 条（每分钟 {rate:.1f}）" + (f'  如：{sample}' if n else ''))
    if heavy:
        print(f'  提醒：{heavy} 个场景的画面文字偏多。用 ./video.sh preview <项目> scene <id> --bare 看无字版，'
              '如果靠画面本身看不懂，说明是文字在替画面解释。')
    return heavy


def main():
    p = project()
    if '--texts' in sys.argv[1:]:
        _, per_scene, film = scan_texts()
        text_report(per_scene, film)
        return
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
    all_texts, per_scene, film = scan_texts()
    text_report(per_scene, film)
    texts = [('字幕', c['text']) for s in tl['scenes'] for c in s['cues']] + [('画面', s) for s in all_texts]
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
