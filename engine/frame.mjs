// frame.mjs —— 把时间轴、场景、镜头、字幕组合成一帧 SVG
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { W, H, C, PANEL_STEP, Ctx, FONT_SANS, ease, lerp, clamp, prog, TEXT, measure } from './lib.mjs';
import { PROJ, BUILD, FPS as CFG_FPS } from './config.mjs';

const { SCENES } = await import(pathToFileURL(path.join(PROJ, 'scenes.mjs')).href);
const TLF = path.join(BUILD, 'timeline.json');
if (!fs.existsSync(TLF)) throw new Error('还没有时间轴：先运行 ./video.sh synth <项目>');
export const TL = JSON.parse(fs.readFileSync(TLF, 'utf8'));
export const FPS = CFG_FPS;

export function loadTextCache() {
  const f = path.join(BUILD, 'textcache.json');
  if (!fs.existsSync(f)) return 0;
  const obj = JSON.parse(fs.readFileSync(f, 'utf8'));
  for (const [k, v] of Object.entries(obj)) TEXT.cache.set(k, v);
  return TEXT.cache.size;
}

// ---- 场景布局：每个场景占若干块画板，沿世界坐标 x 轴一字排开
const SC = [];
{
  let x = 0;
  TL.scenes.forEach((s, i) => {
    const def = SCENES[s.id];
    if (!def) throw new Error('缺少场景 ' + s.id);
    const n = s.cues.length;
    const T = (k, off = 0) => s.cues[Math.min(k, n - 1)].start + off;
    const E = (k, off = 0) => s.cues[Math.min(k, n - 1)].end + off;
    const D = k => E(k) - T(k);
    const env = { T, E, D, S: s.start, Z: s.end, n, cues: s.cues };
    SC.push({ s, def, env, base: x, next: TL.scenes[i + 1]?.start ?? TL.duration });
    x += (def.panels || 1) * PANEL_STEP;
  });
}

// ---- 镜头关键帧
const KF = [];
for (const q of SC) {
  const cams = q.def.cams ? q.def.cams(q.env) : [];
  if (!cams.length || cams[0][0] > q.s.start + .01) cams.unshift([q.s.start - .3, 0]);
  for (const [t, panel, o = {}] of cams) KF.push({ t, x: q.base + panel * PANEL_STEP + (o.x ?? 960), y: o.y ?? 540, z: o.z ?? 1, d: o.d ?? 1.3 });
}
KF.sort((a, b) => a.t - b.t);
KF[0].t = -10; KF[0].d = .001;
for (let i = 0; i < KF.length; i++) {
  const k = KF[i];
  if (!i) { k.from = { x: k.x, y: k.y, z: k.z }; continue; }
  const p = KF[i - 1], e = ease((k.t - p.t) / p.d);
  k.from = { x: lerp(p.from.x, p.x, e), y: lerp(p.from.y, p.y, e), z: Math.exp(lerp(Math.log(p.from.z), Math.log(p.z), e)) };
}
export function camera(t) {
  let i = 0;
  while (i + 1 < KF.length && KF[i + 1].t <= t) i++;
  const k = KF[i], e = ease((t - k.t) / k.d);
  return { x: lerp(k.from.x, k.x, e), y: lerp(k.from.y, k.y, e), z: Math.exp(lerp(Math.log(k.from.z), Math.log(k.z), e)) };
}

// ---- 字幕
const CUES = TL.scenes.flatMap(s => s.cues);
export const SUB_SIZE = 40;
export function subLines(text) {
  const s = text.replace(/[，。；：、]$/, '');
  if (measure(s, SUB_SIZE, FONT_SANS) <= 1560) return [s];
  // 在最靠近中间的标点处断成两行
  const mid = s.length / 2; let best = -1;
  for (let i = 1; i < s.length - 1; i++) if ('，。；：、？！'.includes(s[i]) && (best < 0 || Math.abs(i - mid) < Math.abs(best - mid))) best = i;
  if (best < 0) best = Math.floor(mid) - 1;
  return [s.slice(0, best + 1).replace(/[，；：、]$/, ''), s.slice(best + 1)];
}
function subtitles(t) {
  const c = new Ctx(t, 0);
  for (const q of CUES) {
    if (t < q.start - .05 || t > q.end + .25) continue;
    const op = Math.min(prog(t, q.start - .05, .15), 1 - prog(t, q.end + .1, .15));
    const lines = subLines(q.text);
    lines.forEach((ln, i) => c.text(ln, 960, 1030 - (lines.length - 1 - i) * 54, { instant: true, size: SUB_SIZE, font: FONT_SANS, anchor: 'middle', color: C.ink, halo: C.paper, haloW: 9, op }));
  }
  return c.svg();
}

const DEFS = `<defs><radialGradient id="vg" cx="50%" cy="48%" r="72%"><stop offset="62%" stop-color="#6b5a3a" stop-opacity="0"/><stop offset="100%" stop-color="#6b5a3a" stop-opacity="0.17"/></radialGradient></defs>`;
export function frameSVG(t, { subs = true } = {}) {
  const cam = camera(t);
  let body = '';
  for (const q of SC) {
    if (t < q.s.start - 1.6 || t > q.next + 2.2) continue;
    const c = new Ctx(t, q.base, cam);
    q.def.draw(c, q.env);
    body += c.svg();
  }
  const tr = `translate(960 540) scale(${cam.z.toFixed(4)}) translate(${(-cam.x).toFixed(2)} ${(-cam.y).toFixed(2)})`;
  const end = prog(t, TL.duration - 1.6, 1.4);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${DEFS}<rect width="${W}" height="${H}" fill="${C.paper}"/><g transform="${tr}">${body}</g><rect width="${W}" height="${H}" fill="url(#vg)"/>${subs ? subtitles(t) : ''}${end > 0 ? `<rect width="${W}" height="${H}" fill="${C.paper}" opacity="${end.toFixed(3)}"/>` : ''}</svg>`;
}
export const SCENE_LIST = SC;
