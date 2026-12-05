// scan.mjs —— 抽查所有帧，找出会让 resvg 崩溃的帧（崩溃会直接中止整个渲染）
//   scan [步长=6]   步长 1 = 逐帧全查（较慢）；并发数固定为 4，避免占满 CPU
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { BUILD, FPS } from './config.mjs';

const SELF = fileURLToPath(import.meta.url);
if (process.argv[2] === 'child') {
  const [a, b, step, pf] = process.argv.slice(3);
  const m = await import('./frame.mjs'); m.loadTextCache();
  const { Resvg } = await import('@resvg/resvg-js');
  for (let f = +a; f < +b; f += +step) { fs.writeFileSync(pf, String(f)); new Resvg(m.frameSVG(f / FPS), { font: { loadSystemFonts: false } }).render(); }
  fs.writeFileSync(pf, 'done');
} else {
  const { TL } = await import('./frame.mjs');
  const step = +(process.argv[2] || 6), total = Math.ceil(TL.duration * FPS), N = 4, per = Math.ceil(total / N);
  const bad = [], t0 = Date.now();
  const run = (a, b, i) => new Promise(res => {
    const pf = path.join(BUILD, `_scan${i}.txt`);
    const p = spawn('node', [SELF, 'child', a, b, step, pf], { stdio: 'ignore' });
    p.on('exit', async () => {
      const s = fs.readFileSync(pf, 'utf8'); fs.rmSync(pf);
      if (s === 'done') return res();
      bad.push(+s); console.log('崩溃帧', +s, `${(+s / FPS).toFixed(2)}s`);
      await run(+s + step, b, i); res();
    });
  });
  await Promise.all(Array.from({ length: N }, (_, i) => run(i * per, Math.min(total, (i + 1) * per), i)));
  fs.writeFileSync(path.join(BUILD, 'bad_frames.json'), JSON.stringify(bad.sort((x, y) => x - y)));
  console.log(`检查完成（步长 ${step}，${((Date.now() - t0) / 1000).toFixed(0)}s）：崩溃帧 ${bad.length} 个`);
  if (bad.length) process.exit(1);
}
