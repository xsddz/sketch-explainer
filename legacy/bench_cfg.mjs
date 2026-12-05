// bench_cfg.mjs —— 对比不同 并行任务×编码线程 组合的速度和整机 CPU 占用（换机器后用来重新选默认配置）
//   bench "1x2 2x2 4x2 6x1" [t0=300] [t1=330]
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { BUILD, FPS } from './config.mjs';

const RENDER = path.join(path.dirname(fileURLToPath(import.meta.url)), 'render.mjs');
const combos = (process.argv[2] || '1x2 2x2 4x2 6x1').split(/\s+/);
const t0 = process.argv[3] || '300', t1 = process.argv[4] || '330';
const frames = Math.round((t1 - t0) * FPS), tmp = path.join(BUILD, '_bench.mp4');
const snap = () => os.cpus().reduce((s, c) => { const t = c.times; s.busy += t.user + t.nice + t.sys + t.irq; s.all += t.user + t.nice + t.sys + t.irq + t.idle; return s; }, { busy: 0, all: 0 });

for (const c of combos) {
  const [j, t] = c.split('x');
  const a = snap(), start = Date.now();
  const r = spawnSync('/usr/sbin/taskpolicy', ['-c', 'utility', 'node', RENDER, t0, t1], { env: { ...process.env, JOBS: j, FF_THREADS: t, OUT_FILE: tmp, NO_SRT: '1' }, encoding: 'utf8' });
  const sec = (Date.now() - start) / 1000, b = snap();
  if (r.status !== 0) { console.log(c, '失败', r.stderr); continue; }
  const cpu = 100 * (b.busy - a.busy) / (b.all - a.all);
  console.log(`${c.padEnd(5)}  ${(frames / sec).toFixed(1).padStart(6)} fps  整机 CPU ${cpu.toFixed(0).padStart(3)}%`);
  spawnSync('/bin/sleep', ['8']);
}
fs.rmSync(tmp, { force: true });
