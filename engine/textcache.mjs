// textcache.mjs —— 扫一遍整条时间轴，收集所有用到的文字，一次性转成路径（场景文字有改动就要重跑）
import fs from 'node:fs';
import path from 'node:path';
import { Resvg } from '@resvg/resvg-js';
import { TEXT } from './lib.mjs';
import { SETTINGS, BUILD } from './config.mjs';
import { TL, frameSVG, loadTextCache } from './frame.mjs';

loadTextCache();
const t0 = Date.now();
for (let t = -1; t < TL.duration + 1; t += .1) frameSVG(t);
const todo = [...TEXT.missing.values()].filter(e => !TEXT.cache.has(`${e.font}|${e.size}|${e.str}`));
console.log(`扫描 ${((Date.now() - t0) / 1000).toFixed(1)}s，新文字 ${todo.length} 条（已有 ${TEXT.cache.size}）`);
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const out = {};
for (let b = 0; b < todo.length; b += 400) {
  const batch = todo.slice(b, b + 400);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100">${batch.map((e, i) => `<g id="t${i}"><text x="0" y="0" font-family="${e.font}" font-size="${e.size}">${esc(e.str)}</text></g>`).join('')}</svg>`;
  const s = new Resvg(svg, { font: { fontFiles: SETTINGS.fonts, loadSystemFonts: false } }).toString();
  const parts = s.split(/<g id="t(\d+)">/);
  for (let i = 1; i < parts.length; i += 2) {
    const e = batch[+parts[i]], seg = parts[i + 1];
    const paths = [...seg.matchAll(/<path[^>]*\sd="([^"]+)"[^>]*\/>/g)].map(m => m[1]);
    let minX = Infinity, maxX = -Infinity;
    for (const d of paths) {
      const nums = d.match(/-?\d*\.?\d+(?:e-?\d+)?/g).map(Number);
      for (let k = 0; k < nums.length; k += 2) { minX = Math.min(minX, nums[k]); maxX = Math.max(maxX, nums[k]); }
    }
    if (!paths.length) { minX = 0; maxX = e.size * .3; }
    const d = paths.map(p => `<path d="${p.replace(/(\d\.\d)\d+/g, '$1')}"/>`).join('');
    out[`${e.font}|${e.size}|${e.str}`] = { d, w: maxX - minX, x0: minX };
  }
}
const f = path.join(BUILD, 'textcache.json');
const old = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {};
// 只保留当前画面实际用到的文字，旧文字自动清掉（成品检查会扫描这里的文字）
const merged = Object.fromEntries(Object.entries({ ...old, ...out }).filter(([k]) => TEXT.used.has(k)));
fs.writeFileSync(f, JSON.stringify(merged));
console.log(`新增 ${Object.keys(out).length} 条，清理 ${Object.keys(old).length + Object.keys(out).length - Object.keys(merged).length} 条，共 ${Object.keys(merged).length} 条，用时 ${((Date.now() - t0) / 1000).toFixed(1)}s`);
