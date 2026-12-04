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

// ---- 场景布局：默认沿世界坐标 x 轴一字排开；若场景提供 pos:[wx,wy] 则进入 2D 巨幅白板坐标系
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
    const bs = s.beats || [];
    const B = (k, off = 0) => (bs[Math.min(k, bs.length - 1)]?.start ?? s.start) + off;   // 第 k 个无对白节拍的开始时间
    const BE = (k, off = 0) => (bs[Math.min(k, bs.length - 1)]?.end ?? s.start) + off;
    const env = { T, E, D, B, BE, S: s.start, Z: s.end, n, cues: s.cues, beats: bs };
    const base = def.pos ? def.pos[0] : x;
    const baseY = def.pos ? def.pos[1] : 0;
    const bounds = def.bounds || [base - 500, baseY - 500, base + (def.panels || 1) * PANEL_STEP + 500, baseY + 1600];
    SC.push({ s, def, env, base, baseY, bounds, next: TL.scenes[i + 1]?.start ?? TL.duration, frozen: null });
    if (!def.pos) x += (def.panels || 1) * PANEL_STEP;
  });
}

// ---- 镜头关键帧（支持 trans:'pan'|'fade'|'cut'、世界坐标 wx/wy、弧线路径 bend:[dx,dy]、呼吸拉远 dip）
const KF = [];
for (const q of SC) {
  const cams = q.def.cams ? q.def.cams(q.env) : [];
  const defTrans = q.def.trans || 'pan';
  if (!cams.length || cams[0][0] > q.s.start + .01) cams.unshift([q.s.start - .3, 0, { trans: defTrans }]);
  else if (!cams[0][2]?.trans && defTrans !== 'pan') cams[0] = [cams[0][0], cams[0][1], { ...(cams[0][2] || {}), trans: defTrans }];
  for (const [t, panel, o = {}] of cams) {
    const trans = o.trans || 'pan';
    const d = o.d ?? (trans === 'fade' ? .85 : trans === 'cut' ? .001 : 1.3);
    const wx = o.wx != null ? o.wx : q.base + (panel || 0) * PANEL_STEP + (o.x ?? 960);
    const wy = o.wy != null ? o.wy : q.baseY + (o.y ?? 540);
    KF.push({ t, x: wx, y: wy, z: o.z ?? 1, d, trans, dip: o.dip || 0, bend: o.bend || null });
  }
}
KF.sort((a, b) => a.t - b.t);
KF[0].t = -10; KF[0].d = .001; KF[0].trans = 'cut';
function evalKF(k, u) {
  if (k.trans === 'cut') return { x: k.x, y: k.y, z: k.z, fade: 0 };
  if (k.trans === 'fade') {
    const fade = u < .5 ? ease(u * 2) : 1 - ease((u - .5) * 2);
    const pos = u < .5 ? k.from : k;
    return { x: pos.x, y: pos.y, z: pos.z, fade };
  }
  const e = ease(u);
  let cx = lerp(k.from.x, k.x, e), cy = lerp(k.from.y, k.y, e);
  if (k.bend) { const m = 2 * e * (1 - e); cx += k.bend[0] * m; cy += k.bend[1] * m; }
  let cz = Math.exp(lerp(Math.log(k.from.z), Math.log(k.z), e));
  if (k.dip) cz *= Math.exp(Math.log(k.dip) * Math.sin(Math.PI * e));
  return { x: cx, y: cy, z: cz, fade: 0 };
}
for (let i = 0; i < KF.length; i++) {
  const k = KF[i];
  if (!i) { k.from = { x: k.x, y: k.y, z: k.z }; continue; }
  const p = KF[i - 1], u = clamp((k.t - p.t) / p.d);
  const pos = evalKF(p, u);
  k.from = { x: pos.x, y: pos.y, z: pos.z };
}
export function camera(t) {
  let i = 0;
  while (i + 1 < KF.length && KF[i + 1].t <= t) i++;
  const k = KF[i], u = clamp((t - k.t) / k.d);
  return evalKF(k, u);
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

const boxVisible = (b, cam) => {
  const sx0 = (b[0] - cam.x) * cam.z + 960, sx1 = (b[2] - cam.x) * cam.z + 960;
  const sy0 = (b[1] - cam.y) * cam.z + 540, sy1 = (b[3] - cam.y) * cam.z + 540;
  return sx1 > -80 && sx0 < 2000 && sy1 > -80 && sy0 < 1160;
};

const DEFS = `<defs><radialGradient id="vg" cx="50%" cy="48%" r="72%"><stop offset="62%" stop-color="#6b5a3a" stop-opacity="0"/><stop offset="100%" stop-color="#6b5a3a" stop-opacity="0.17"/></radialGradient></defs>`;
export function frameSVG(t, { subs = true } = {}) {
  const cam = camera(t);
  let body = '';
  for (const q of SC) {
    if (q.def.persist) {
      if (t < q.s.start - 1.6) continue;
      if (!boxVisible(q.bounds, cam)) continue;
      if (t > q.next + 3.0) {
        if (!q.frozen) {
          const ft = q.def.freezeAt ? q.def.freezeAt(q.env) : q.next + 3.0;
          const c = new Ctx(ft, q.base, null, q.baseY);
          q.def.draw(c, q.env);
          const svg = c.svg();
          if (TEXT.cache.size > 0 && TEXT.missing.size === 0) q.frozen = svg;
          body += svg;
        } else body += q.frozen;
        continue;
      }
    } else if (t < q.s.start - 1.6 || t > q.next + 2.2) continue;
    const c = new Ctx(t, q.base, cam, q.baseY);
    q.def.draw(c, q.env);
    body += c.svg();
  }
  const tr = `translate(960 540) scale(${cam.z.toFixed(4)}) translate(${(-cam.x).toFixed(2)} ${(-cam.y).toFixed(2)})`;
  const end = prog(t, TL.duration - 1.6, 1.4);
  const veil = Math.max(cam.fade || 0, end);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${DEFS}<rect width="${W}" height="${H}" fill="${C.paper}"/><g transform="${tr}">${body}</g>${veil > 0.001 ? `<rect width="${W}" height="${H}" fill="${C.paper}" fill-opacity="${veil.toFixed(3)}"/>` : ''}<rect width="${W}" height="${H}" fill="url(#vg)"/>${subs ? subtitles(t) : ''}</svg>`;
}
export const SCENE_LIST = SC;
