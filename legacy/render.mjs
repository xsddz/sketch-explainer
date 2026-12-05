// render.mjs —— 多线程渲染无声视频 + 同名 .srt（请通过 ./video.sh render 调用，会以后台优先级运行）
//   render            全片 → <项目>/out/<输出名>.mp4 + .srt
//   render 60 90      只渲染 60–90 秒 → <项目>/build/片段_60-90.mp4（调试用）
//   环境变量：PROFILE=balanced|quiet|fast  JOBS=N  FF_THREADS=N  CHECK=1  OUT_FILE=路径  NO_SRT=1
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import { Resvg } from '@resvg/resvg-js';
import { FF, OUT, BUILD, NAME } from './config.mjs';
import { TL, FPS, frameSVG, loadTextCache } from './frame.mjs';

// ---------- 机器体检 + 自适应配置 ----------
//   PROFILE=balanced|quiet|fast  （默认 balanced；电池供电时 fast 会被降为 balanced，除非 FORCE=1）
//   JOBS=N  FF_THREADS=N  手动覆盖；CHECK=1 只打印配置不渲染
//   实测（M5 10 核，bench_cfg.mjs）：1×2 61fps/27% CPU；2×2 105fps/45%；4×2 161fps/72%；5×1 175fps/80%；6×1 183fps/83%
//   → balanced 取拐点 4×2：约 90% 的最高速度，给系统留约 3 个核
function sysctl(k) { const r = spawnSync('/usr/sbin/sysctl', ['-n', k]); return r.status === 0 ? r.stdout.toString().trim() : ''; }
function memFreePct() { return Number(sysctl('kern.memorystatus_level')) || 50; }   // macOS 的“可用内存百分比”
function onBattery() { const r = spawnSync('/usr/bin/pmset', ['-g', 'batt']); return r.status === 0 && /Battery Power/.test(r.stdout.toString()); }
function swapUsedMB() { const m = /used = ([\d.]+)M/.exec(sysctl('vm.swapusage')); return m ? +m[1] : 0; }

function planConfig() {
  const cores = os.cpus().length;
  const pCores = Number(sysctl('hw.perflevel0.physicalcpu')) || Math.ceil(cores / 2);
  const memGB = os.totalmem() / 2 ** 30, freePct = memFreePct(), availGB = memGB * freePct / 100;
  const load = os.loadavg()[0], battery = onBattery(), swap = swapUsedMB();
  let profile = process.env.PROFILE || 'balanced';
  const notes = [];
  if (battery && profile === 'fast' && !process.env.FORCE) { notes.push('电池供电，fast → balanced'); profile = 'balanced'; }
  // 各档：并行任务数按核心数缩放（10 核 → quiet 1、balanced 4、fast 6）
  const P = { quiet: { share: 0.1, ff: 2 }, balanced: { share: 0.4, ff: 2 }, fast: { share: 0.6, ff: 1 } }[profile] ?? { share: 0.4, ff: 2 };
  let jobs = Math.max(1, Math.round(cores * P.share));
  // 机器上已有的负载（超出 3 的部分）每 3 个就让出 1 个任务
  const busy = Math.max(0, load - 3);
  if (busy >= 3) { jobs -= Math.floor(busy / 3); notes.push(`其他程序负载较高（${load.toFixed(1)}），减少任务数`); }
  if (swap > 512) { jobs -= 1; notes.push(`已在用交换区 ${swap.toFixed(0)}MB`); }
  const ffThreads = Math.max(1, Number(process.env.FF_THREADS) || P.ff);
  // 每个任务约占 0.8GB 内存；始终给系统留 8GB
  const memJobs = Math.max(1, Math.floor((availGB - 8) / 0.8));
  if (memJobs < jobs) { jobs = memJobs; notes.push('受可用内存限制'); }
  jobs = Math.max(1, Math.min(jobs, cores - 2));
  if (process.env.JOBS) jobs = Math.max(1, Number(process.env.JOBS));
  return { cores, pCores, memGB, freePct, load, battery, profile, jobs, ffThreads, notes,
    // 负载均值本身就包含我们自己的线程，所以门槛设在“明显超订”的水平（10 核：>15 暂停，<10 继续）
    pauseLoad: Number(process.env.PAUSE_LOAD) || cores * 1.5, resumeLoad: Number(process.env.RESUME_LOAD) || cores * 1.0 };
}

if (isMainThread) {
  const full = process.argv[2] == null;
  const t0 = +(process.argv[2] ?? 0), t1 = +(process.argv[3] ?? TL.duration);
  const out = process.env.OUT_FILE || (full ? path.join(OUT, NAME + '.mp4') : path.join(BUILD, `片段_${t0}-${t1}.mp4`));
  const cfg = planConfig();
  console.log(`机器：${cfg.cores} 核（性能核 ${cfg.pCores}），内存 ${cfg.memGB.toFixed(0)}GB，可用 ${cfg.freePct}%，1 分钟负载 ${cfg.load.toFixed(2)}，${cfg.battery ? '电池' : '电源'}供电`);
  console.log(`配置：${cfg.profile}，并行任务 ${cfg.jobs}，每个编码器 ${cfg.ffThreads} 线程${cfg.notes.length ? '（' + cfg.notes.join('；') + '）' : ''}`);
  console.log(`保护：负载 > ${cfg.pauseLoad.toFixed(1)} 或可用内存 < 20% 时暂停，负载 < ${cfg.resumeLoad.toFixed(1)} 且内存 > 30% 时继续`);
  if (process.env.CHECK) process.exit(0);
  let niceOK = false;
  try { os.setPriority(0, 10); niceOK = os.getPriority(0) === 10; } catch {}   // 降低优先级：前台应用和 WindowServer 优先
  console.log(`优先级：${niceOK ? '已降为 nice 10' : '无法调整（继续以普通优先级运行）'}`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const f0 = Math.floor(t0 * FPS), f1 = Math.ceil(t1 * FPS);
  const N = cfg.jobs;
  const per = Math.ceil((f1 - f0) / N);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ae-'));
  const begin = Date.now();
  const done = new Array(N).fill(0);
  const jobs = [];
  // 运行时看门狗：通过共享内存通知各线程暂停/继续
  const flag = new Int32Array(new SharedArrayBuffer(4));
  let paused = false, pausedMs = 0, pauseAt = 0;
  const guard = setInterval(() => {
    const load = os.loadavg()[0], free = memFreePct();
    if (!paused && (load > cfg.pauseLoad || free < 20)) {
      paused = true; pauseAt = Date.now(); Atomics.store(flag, 0, 1);
      process.stdout.write(`\n⏸ 暂停：负载 ${load.toFixed(1)}，可用内存 ${free}%\n`);
    } else if (paused && load < cfg.resumeLoad && free > 30) {
      paused = false; pausedMs += Date.now() - pauseAt; Atomics.store(flag, 0, 0);
      process.stdout.write(`▶ 继续：负载 ${load.toFixed(1)}，可用内存 ${free}%\n`);
    }
  }, 3000);
  for (let i = 0; i < N; i++) {
    const a = f0 + i * per, b = Math.min(f1, a + per);
    if (a >= b) continue;
    const seg = path.join(tmp, `seg${String(i).padStart(2, '0')}.mp4`);
    jobs.push(new Promise((res, rej) => {
      const w = new Worker(new URL(import.meta.url), { workerData: { a, b, seg, flag, ffThreads: cfg.ffThreads } });
      w.on('message', m => {
        done[i] = m;
        const total = done.reduce((s, v) => s + v, 0), el = (Date.now() - begin - pausedMs) / 1000;
        if (m % 240 === 0) process.stdout.write(`\r${(100 * total / (f1 - f0)).toFixed(1)}%  ${(total / el).toFixed(1)} fps  ETA ${((f1 - f0 - total) / (total / el) / 60).toFixed(1)} min  负载 ${os.loadavg()[0].toFixed(1)}  内存可用 ${memFreePct()}%   `);
      });
      w.on('error', rej);
      w.on('exit', c => c === 0 ? res(seg) : rej(new Error('worker exit ' + c)));
    }));
  }
  const segs = await Promise.all(jobs).finally(() => clearInterval(guard));
  fs.writeFileSync(path.join(tmp, 'list.txt'), segs.map(s => `file '${s}'`).join('\n'));
  const r = spawnSync(FF, ['-y', '-hide_banner', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', path.join(tmp, 'list.txt'), '-c', 'copy', '-movflags', '+faststart', out]);
  if (r.status !== 0) throw new Error(r.stderr.toString());
  fs.rmSync(tmp, { recursive: true, force: true });
  // 同名字幕（方便单独使用，或上传到视频平台）
  const stamp = v => { const ms = Math.round(v * 1000); const h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, s = Math.floor(ms / 1000) % 60; return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms % 1000).padStart(3, '0')}`; };
  const cues = TL.scenes.flatMap(s => s.cues).filter(c => c.start >= t0 && c.start < t1);
  if (!process.env.NO_SRT) fs.writeFileSync(out.replace(/\.mp4$/i, '.srt'), cues.map((c, i) => `${i + 1}\n${stamp(c.start - t0)} --> ${stamp(c.end - t0)}\n${c.text}\n`).join('\n'));
  console.log(`\n完成：${f1 - f0} 帧，${((Date.now() - begin) / 60000).toFixed(1)} 分钟 → ${out}`);
} else {
  const { a, b, seg, flag, ffThreads } = workerData;
  loadTextCache();
  const ff = spawn(FF, ['-y', '-hide_banner', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', '1920x1080', '-r', String(FPS), '-i', 'pipe:0',
    '-c:v', 'libx264', '-threads', String(ffThreads), '-preset', 'medium', '-crf', '19', '-tune', 'animation', '-pix_fmt', 'yuv420p', '-r', String(FPS), seg], { stdio: ['pipe', 'ignore', 'inherit'] });
  const write = buf => new Promise(r => ff.stdin.write(buf) ? r() : ff.stdin.once('drain', r));
  for (let f = a; f < b; f++) {
    while (Atomics.load(flag, 0) === 1) Atomics.wait(flag, 0, 1, 1000);   // 看门狗要求暂停时原地等待
    const img = new Resvg(frameSVG(f / FPS), { font: { loadSystemFonts: false } }).render();
    await write(img.pixels);
    parentPort.postMessage(f - a + 1);
  }
  ff.stdin.end();
  await new Promise(r => ff.on('close', r));
}
