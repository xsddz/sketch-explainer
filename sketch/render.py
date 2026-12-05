"""渲染无声视频 + 同名 .srt（请通过 ./video.sh render 调用，会以后台优先级运行）。

  python -m sketch.render            全片 → <项目>/out/<输出名>.mp4 + .srt
  python -m sketch.render 60 90      只渲染 60–90 秒 → <项目>/build/片段_60-90.mp4

按 10 秒一段分段渲染，完成的段落会保留：中途被打断，再次运行会从没完成的段落继续。
画面代码或时间轴有改动时，自动作废旧的段落。
环境变量：PROFILE=balanced（默认）|quiet|fast  JOBS=N  FF_THREADS=N  CHECK=1（只打印配置）
"""
import hashlib
import math
import multiprocessing as mp
import os
import shutil
import subprocess
import sys
import time
from pathlib import Path

from .config import FF, FPS, H, ROOT, W, project

SEG = 10 * FPS


# ------------------------------------------------------------ 机器体检与配置
def sysctl(k):
    r = subprocess.run(['/usr/sbin/sysctl', '-n', k], capture_output=True, text=True)
    return r.stdout.strip() if r.returncode == 0 else ''


def mem_free_pct():
    try:
        return int(sysctl('kern.memorystatus_level'))
    except ValueError:
        return 50


def on_battery():
    r = subprocess.run(['/usr/bin/pmset', '-g', 'batt'], capture_output=True, text=True)
    return r.returncode == 0 and 'Battery Power' in r.stdout


def plan():
    cores = os.cpu_count() or 4
    mem_gb = int(sysctl('hw.memsize') or 0) / 2 ** 30 or 16
    free = mem_free_pct()
    load = os.getloadavg()[0]
    battery = on_battery()
    profile = os.environ.get('PROFILE', 'balanced')
    notes = []
    if battery and profile == 'fast' and not os.environ.get('FORCE'):
        notes.append('电池供电，fast → balanced'); profile = 'balanced'
    share, ff = {'quiet': (.1, 2), 'balanced': (.4, 2), 'fast': (.6, 1)}.get(profile, (.4, 2))
    jobs = max(1, round(cores * share))
    busy = max(0.0, load - 3)
    if busy >= 3:
        jobs -= int(busy // 3); notes.append(f'其他程序负载较高（{load:.1f}），减少任务数')
    mem_jobs = max(1, int((mem_gb * free / 100 - 8) / .6))
    if mem_jobs < jobs:
        jobs = mem_jobs; notes.append('受可用内存限制')
    jobs = max(1, min(jobs, cores - 2))
    if os.environ.get('JOBS'):
        jobs = max(1, int(os.environ['JOBS']))
    ff = max(1, int(os.environ.get('FF_THREADS', ff)))
    return dict(cores=cores, mem=mem_gb, free=free, load=load, battery=battery, profile=profile, jobs=jobs, ff=ff,
                notes=notes, pause=cores * 1.5, resume=cores * 1.0)


# ------------------------------------------------------------ 工作进程
_FILM = None


def _init(pdir, flag):
    global _FILM, _FLAG
    os.environ['VIDEO_PROJECT'] = pdir
    from .frame import Film
    _FILM, _FLAG = Film(pdir), flag


def _segment(job):
    import skia
    a, b, out, threads = job
    tmp = out.with_suffix('.tmp.mp4')
    surf = skia.Surface(W, H)
    cv = surf.getCanvas()
    pix = 'bgra' if surf.imageInfo().colorType() == skia.kBGRA_8888_ColorType else 'rgba'
    ff = subprocess.Popen([FF, '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', pix, '-s', f'{W}x{H}', '-r', str(FPS),
                           '-i', 'pipe:0', '-c:v', 'libx264', '-threads', str(threads), '-preset', 'medium', '-crf', '19',
                           '-tune', 'animation', '-pix_fmt', 'yuv420p', '-r', str(FPS), str(tmp)], stdin=subprocess.PIPE)
    for f in range(a, b):
        while _FLAG.value:
            time.sleep(1)
        _FILM.render(cv, f / FPS)
        ff.stdin.write(surf.makeImageSnapshot().tobytes())
    ff.stdin.close()
    if ff.wait() != 0:
        raise RuntimeError(f'ffmpeg 编码失败：{out.name}')
    tmp.rename(out)
    return b - a


# ------------------------------------------------------------ 主流程
def signature(p):
    """画面代码 + 时间轴 + 引擎版本的指纹：任何一个变了，旧段落就作废。"""
    h = hashlib.sha1()
    files = sorted((ROOT / 'sketch').glob('*.py')) + sorted(p.dir.glob('*.py')) + [p.build / 'timeline.json', p.dir / 'project.json']
    for f in files:
        if f.exists():
            h.update(f.name.encode()); h.update(f.read_bytes())
    return h.hexdigest()[:12]


def stamp(v):
    ms = round(v * 1000)
    return f'{ms // 3600000:02d}:{ms // 60000 % 60:02d}:{ms // 1000 % 60:02d},{ms % 1000:03d}'


def main(argv):
    p = project()
    tl = p.timeline
    cfg = plan()
    print(f"机器：{cfg['cores']} 核，内存 {cfg['mem']:.0f}GB，可用 {cfg['free']}%，1 分钟负载 {cfg['load']:.2f}，{'电池' if cfg['battery'] else '电源'}供电")
    print(f"配置：{cfg['profile']}，并行任务 {cfg['jobs']}，每个编码器 {cfg['ff']} 线程" + (f"（{'；'.join(cfg['notes'])}）" if cfg['notes'] else ''))
    print(f"保护：负载 > {cfg['pause']:.0f} 或可用内存 < 20% 时暂停，负载 < {cfg['resume']:.0f} 且内存 > 30% 时继续")
    if os.environ.get('CHECK'):
        return
    full = not argv
    t0, t1 = (0.0, tl['duration']) if full else (float(argv[0]), float(argv[1]))
    f0, f1 = int(t0 * FPS), math.ceil(t1 * FPS)
    out = p.out / f'{p.name}.mp4' if full else p.build / f'片段_{argv[0]}-{argv[1]}.mp4'
    sig = signature(p)
    segroot = p.build / 'segments'
    segdir = segroot / sig
    segdir.mkdir(parents=True, exist_ok=True)
    for old in segroot.iterdir():
        if old.is_dir() and old.name != sig:
            shutil.rmtree(old, ignore_errors=True)
    segs = []
    for k in range(f0 // SEG, math.ceil(f1 / SEG)):
        a, b = max(f0, k * SEG), min(f1, (k + 1) * SEG)
        if a < b:
            segs.append((a, b, segdir / f'seg_{a:06d}_{b:06d}.mp4', cfg['ff']))
    for f in segdir.glob('*.tmp.mp4'):
        f.unlink()
    todo = [s for s in segs if not s[2].exists()]
    done_frames = sum(s[1] - s[0] for s in segs if s[2].exists())
    total = f1 - f0
    if done_frames:
        print(f'继续上次的渲染：已完成 {done_frames} 帧，剩余 {total - done_frames} 帧')
    begin, paused_s, pause_at = time.time(), 0.0, 0.0
    if todo:
        ctx = mp.get_context('spawn')
        flag = ctx.Value('b', 0)
        with ctx.Pool(min(cfg['jobs'], len(todo)), initializer=_init, initargs=(str(p.dir), flag)) as pool:
            it = pool.imap_unordered(_segment, todo)
            rendered, n = 0, 0
            last_check = 0.0
            while n < len(todo):
                try:
                    rendered += it.next(timeout=3); n += 1
                except mp.TimeoutError:
                    pass
                now = time.time()
                if now - last_check >= 3:
                    last_check = now
                    load, free = os.getloadavg()[0], mem_free_pct()
                    if not flag.value and (load > cfg['pause'] or free < 20):
                        flag.value = 1; pause_at = now
                        print(f'\n⏸ 暂停：负载 {load:.1f}，可用内存 {free}%')
                    elif flag.value and load < cfg['resume'] and free > 30:
                        flag.value = 0; paused_s += now - pause_at
                        print(f'▶ 继续：负载 {load:.1f}，可用内存 {free}%')
                el = max(.1, time.time() - begin - paused_s)
                fps = rendered / el
                left = total - done_frames - rendered
                sys.stdout.write(f'\r{100 * (done_frames + rendered) / total:5.1f}%  {fps:6.1f} fps  剩余约 {left / max(fps, 1) / 60:.1f} 分钟  负载 {os.getloadavg()[0]:.1f}   ')
                sys.stdout.flush()
    lst = segdir / 'list.txt'
    lst.write_text(''.join(f"file '{s[2]}'\n" for s in segs))
    r = subprocess.run([FF, '-y', '-hide_banner', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', str(lst),
                        '-c', 'copy', '-movflags', '+faststart', str(out)], capture_output=True, text=True)
    if r.returncode:
        raise SystemExit(r.stderr)
    if full:
        cues = [c for s in tl['scenes'] for c in s['cues'] if t0 <= c['start'] < t1]
        out.with_suffix('.srt').write_text('\n'.join(f"{i + 1}\n{stamp(c['start'] - t0)} --> {stamp(c['end'] - t0)}\n{c['text']}\n"
                                                     for i, c in enumerate(cues)), 'utf-8')
    print(f'\n完成：{total} 帧，{(time.time() - begin) / 60:.1f} 分钟 → {out}')


if __name__ == '__main__':
    main(sys.argv[1:])
