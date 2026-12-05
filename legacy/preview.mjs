// preview.mjs —— 抽帧检查，拼成一张图放到 <项目>/preview/
//   preview scene <场景id> [张数]     某个场景均匀抽帧
//   preview scene <场景id> 0 cues     每句话结束前各抽一帧
//   preview t 12.5 40 61               指定时间点（秒）
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { Resvg } from '@resvg/resvg-js';
import { FF, PREVIEW } from './config.mjs';
import { frameSVG, loadTextCache, SCENE_LIST } from './frame.mjs';

loadTextCache();
const [mode, ...rest] = process.argv.slice(2);
let times = [], name = 'times';
if (mode === 'scene') {
  const q = SCENE_LIST.find(s => s.s.id === rest[0]);
  if (!q) { console.error('没有这个场景：' + rest[0] + '\n可选：' + SCENE_LIST.map(s => s.s.id).join(' ')); process.exit(1); }
  const n = +(rest[1] || 8), a = q.s.start + .3, b = q.next - .2;
  times = Array.from({ length: n }, (_, i) => a + (b - a) * (i + 1) / (n + 1));
  if (rest[2] === 'cues') times = q.s.cues.map(c => c.end - .05);
  name = rest[0];
} else if (mode === 't') times = rest.map(Number);
else { console.error('用法：preview scene <id> [n] | preview t <秒> ...'); process.exit(1); }
const files = times.map((t, i) => {
  const f = path.join(PREVIEW, `_${i}.png`);
  fs.writeFileSync(f, new Resvg(frameSVG(t), { font: { loadSystemFonts: false } }).render().asPng());
  return f;
});
const cols = times.length <= 4 ? 2 : times.length <= 9 ? 3 : 4, rows = Math.ceil(times.length / cols);
const out = path.join(PREVIEW, `${name}.jpg`);
const args = ['-y', '-hide_banner', '-loglevel', 'error'];
files.forEach(f => args.push('-i', f));
const pad = cols * rows - files.length;
let fc = files.map((_, i) => `[${i}:v]scale=640:360,drawbox=x=0:y=0:w=640:h=360:color=gray:t=1[v${i}]`).join(';');
const inputs = files.map((_, i) => `[v${i}]`).join('');
for (let i = 0; i < pad; i++) fc += `;color=c=white:s=640x360:d=1[p${i}]`;
fc += `;${inputs}${Array.from({ length: pad }, (_, i) => `[p${i}]`).join('')}xstack=inputs=${cols * rows}:layout=${Array.from({ length: cols * rows }, (_, i) => `${(i % cols) * 640}_${Math.floor(i / cols) * 360}`).join('|')}[o]`;
const r = spawnSync(FF, [...args, '-filter_complex', fc, '-map', '[o]', '-frames:v', '1', '-q:v', '3', out]);
if (r.status !== 0) { console.error(r.stderr.toString()); process.exit(1); }
files.forEach(f => fs.rmSync(f));
console.log(out, times.map(t => t.toFixed(1)).join(' '));
