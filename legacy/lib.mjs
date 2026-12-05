// lib.mjs —— 手绘白板动画引擎（SVG 即时模式，每帧重新生成）
export const W = 1920, H = 1080;
export const PANEL_STEP = 2200;           // 相邻画板之间的世界坐标距离
export const C = {
  ink: '#2b2a2e', red: '#d6453a', green: '#2e9a58', blue: '#3a76c4', yellow: '#f0b429',
  gray: '#8f8a80', light: '#cfc8b8', paper: '#fbf8f0', soft: '#f1ebdd', white: '#fffdf8',
  pink: '#f3c6bd', mint: '#cdeccf', sky: '#d4e4f6', sand: '#f6e3b4', rust: '#b5651d',
};
export const FONT_HAND = 'Hannotate SC';
export const FONT_SANS = 'Hiragino Sans GB';

export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = t => { t = clamp(t); return t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; };
export const easeOut = t => { t = clamp(t); return 1 - Math.pow(1 - t, 3); };
export const back = t => { t = clamp(t); const c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
export const prog = (t, a, d) => clamp((t - a) / d);
const f1 = v => (Math.round(v * 10) / 10).toString();

function rng(seed) {
  let a = seed | 0;
  return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
function seedOf(pts) {
  const a = pts[0], b = pts[pts.length - 1], m = pts[pts.length >> 1];
  return (Math.round(a[0] * 7.1 + a[1] * 13.3 + b[0] * 3.7 + b[1] * 5.9 + m[0] * 1.3 + m[1] * 2.9) * 2654435761 + pts.length * 97) | 0;
}

// ---------------------------------------------------------------- 形状（局部坐标）
// 每个形状 = { pts, closed, fill, color, w, op }
export const S = (pts, o = {}) => ({ pts, ...o });
export const L = (x1, y1, x2, y2, o) => S([[x1, y1], [x2, y2]], o);
export const poly = (pts, o) => S(pts, o);
export const closed = (pts, o) => S([...pts, pts[0]], { closed: true, ...o });
export function circ(cx, cy, rx, ry = rx, o = {}) {
  const a0 = (o.a0 ?? -100) * Math.PI / 180, sweep = (o.sweep ?? 372) * Math.PI / 180;
  const n = Math.max(18, Math.round((rx + ry) * sweep / 9));
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + sweep * i / n, k = 1 + (o.spiral ?? .035) * i / n;
    pts.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
  }
  return S(pts, { closed: !!o.fill, ...o });
}
export const dot = (cx, cy, r = 4, color = C.ink) => circ(cx, cy, r, r, { fill: color, color, w: 1, sweep: 360, spiral: 0, rough: 0 });
export function arc(cx, cy, r, a0, a1, o = {}) {
  const n = Math.max(6, Math.round(Math.abs(a1 - a0) * r / 500)), pts = [];
  for (let i = 0; i <= n; i++) { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
  return S(pts, o);
}
export function rect(x, y, w, h, o = {}) {
  const r = o.r || 0;
  if (!r) return S([[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y + 2]], { closed: true, ...o });
  return path(`M${x + r} ${y} H${x + w - r} Q${x + w} ${y} ${x + w} ${y + r} V${y + h - r} Q${x + w} ${y + h} ${x + w - r} ${y + h} H${x + r} Q${x} ${y + h} ${x} ${y + h - r} V${y + r} Q${x} ${y} ${x + r} ${y + 1} Z`, o)[0];
}
// 迷你 SVG path 解析：M L H V Q C Z（大写绝对、小写相对）→ 多条折线
export function path(d, o = {}) {
  const toks = d.match(/[MLHVQCZmlhvqcz]|-?\d*\.?\d+(?:e-?\d+)?/g);
  const out = []; let cur = null, x = 0, y = 0, sx = 0, sy = 0, cmd = 'M', i = 0;
  const num = () => parseFloat(toks[i++]);
  while (i < toks.length) {
    if (/[A-Za-z]/.test(toks[i])) cmd = toks[i++];
    const rel = cmd === cmd.toLowerCase(), C0 = cmd.toUpperCase();
    const ox = rel ? x : 0, oy = rel ? y : 0;
    if (C0 === 'M') { x = ox + num(); y = oy + num(); sx = x; sy = y; cur = [[x, y]]; out.push(cur); cmd = rel ? 'l' : 'L'; }
    else if (C0 === 'L') { x = ox + num(); y = oy + num(); cur.push([x, y]); }
    else if (C0 === 'H') { x = (rel ? x : 0) + num(); cur.push([x, y]); }
    else if (C0 === 'V') { y = (rel ? y : 0) + num(); cur.push([x, y]); }
    else if (C0 === 'Q') {
      const x1 = ox + num(), y1 = oy + num(), x2 = ox + num(), y2 = oy + num();
      const n = Math.max(6, Math.round(Math.hypot(x2 - x, y2 - y) / 8));
      for (let k = 1; k <= n; k++) { const t = k / n, u = 1 - t; cur.push([u * u * x + 2 * u * t * x1 + t * t * x2, u * u * y + 2 * u * t * y1 + t * t * y2]); }
      x = x2; y = y2;
    } else if (C0 === 'C') {
      const x1 = ox + num(), y1 = oy + num(), x2 = ox + num(), y2 = oy + num(), x3 = ox + num(), y3 = oy + num();
      const n = Math.max(8, Math.round(Math.hypot(x3 - x, y3 - y) / 7));
      for (let k = 1; k <= n; k++) { const t = k / n, u = 1 - t; cur.push([u * u * u * x + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3, u * u * u * y + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3]); }
      x = x3; y = y3;
    } else if (C0 === 'Z') { cur.push([sx, sy]); cur.closed = true; x = sx; y = sy; }
    else i++;
  }
  return out.map(p => S(p, { closed: !!p.closed, ...o }));
}
export function arrow(x1, y1, x2, y2, o = {}) {
  const a = Math.atan2(y2 - y1, x2 - x1), h = o.head ?? 22, sp = .45;
  const mx = (x1 + x2) / 2 + (o.bend || 0) * Math.cos(a + Math.PI / 2), my = (y1 + y2) / 2 + (o.bend || 0) * Math.sin(a + Math.PI / 2);
  const body = o.bend ? path(`M${x1} ${y1} Q${mx} ${my} ${x2} ${y2}`, o)[0] : L(x1, y1, x2, y2, o);
  const pa = o.bend ? Math.atan2(y2 - my, x2 - mx) : a;
  return [body, poly([[x2 - h * Math.cos(pa - sp), y2 - h * Math.sin(pa - sp)], [x2, y2], [x2 - h * Math.cos(pa + sp), y2 - h * Math.sin(pa + sp)]], o)];
}
// 把形状整体平移/缩放/旋转
export function tf(shapes, dx = 0, dy = 0, s = 1, rot = 0) {
  const c = Math.cos(rot * Math.PI / 180), si = Math.sin(rot * Math.PI / 180);
  return [shapes].flat(9).map(sh => ({ ...sh, pts: sh.pts.map(([x, y]) => [dx + (x * c - y * si) * s, dy + (x * si + y * c) * s]) }));
}

// ---------------------------------------------------------------- 手绘抖动
function densify(pts, step = 7) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / step));
    for (let k = 1; k <= n; k++) out.push([ax + (bx - ax) * k / n, ay + (by - ay) * k / n]);
  }
  return out;
}
function roughen(pts, amp) {
  if (!amp || pts.length < 2) return pts;
  const d = densify(pts), r = rng(seedOf(pts));
  const p1 = r() * 6.28, p2 = r() * 6.28, q1 = .010 + r() * .010, q2 = .03 + r() * .02;
  let s = 0; const out = [];
  for (let i = 0; i < d.length; i++) {
    if (i) s += Math.hypot(d[i][0] - d[i - 1][0], d[i][1] - d[i - 1][1]);
    const a = d[Math.max(0, i - 1)], b = d[Math.min(d.length - 1, i + 1)];
    let nx = -(b[1] - a[1]), ny = b[0] - a[0]; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
    const off = amp * (.7 * Math.sin(s * q1 + p1) + .3 * Math.sin(s * q2 + p2));
    out.push([d[i][0] + nx * off, d[i][1] + ny * off]);
  }
  return out;
}
const plen = p => { let s = 0; for (let i = 1; i < p.length; i++) s += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return s; };
function cut(p, len) {
  const out = [p[0]]; let s = 0;
  for (let i = 1; i < p.length; i++) {
    const d = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
    if (s + d >= len) { const k = (len - s) / (d || 1); out.push([p[i - 1][0] + (p[i][0] - p[i - 1][0]) * k, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * k]); return out; }
    s += d; out.push(p[i]);
  }
  return out;
}
const ptsStr = p => p.map(q => f1(q[0]) + ',' + f1(q[1])).join(' ');

// 文字宽度估算
export function textWidth(str, size) {
  let w = 0;
  for (const ch of str) {
    if (/[\u2E80-\uFFEF]/.test(ch)) w += size;
    else if (ch === ' ') w += size * .3;
    else if (/[0-9]/.test(ch)) w += size * .56;
    else if (/[A-Z]/.test(ch)) w += size * .64;
    else w += size * .5;
  }
  return w;
}
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// ---------------------------------------------------------------- 文字 → 路径缓存
// resvg 每次加载中文字体很慢，所以先把所有文字一次性转成路径（见 textcache.mjs）
export const TEXT = { cache: new Map(), missing: new Map(), used: new Set() };   // used：本次实际绘制过的文字
export const tkey = (font, size, str) => `${font}|${size}|${str}`;
export function measure(str, size, font = FONT_HAND) {
  const e = TEXT.cache.get(tkey(font, size, str));
  return e ? e.w : textWidth(str, size);
}
function textBody(str, size, font, color, x0, y) {
  const k = tkey(font, size, str), e = TEXT.cache.get(k);
  TEXT.used.add(k);
  if (!e) {
    TEXT.missing.set(k, { font, size, str });
    return `<text x="${f1(x0)}" y="${f1(y)}" font-family="${font}" font-size="${size}" fill="${color}">${esc(str)}</text>`;
  }
  return `<g transform="translate(${f1(x0 - e.x0)} ${f1(y)})" fill="${color}">${e.d}</g>`;
}

// ---------------------------------------------------------------- 绘制上下文（每帧一个）
let CLIP = 0;
export class Ctx {
  constructor(t, base = 0, cam = null, baseY = 0) { this.t = t; this.base = base; this.baseY = baseY; this.ox = base; this.oy = baseY; this.buf = []; this.cam = cam; }
  visible(x0, y0, x1, y1) {
    const c = this.cam; if (!c) return true;
    const sx0 = (x0 - c.x) * c.z + 960, sx1 = (x1 - c.x) * c.z + 960, sy0 = (y0 - c.y) * c.z + 540, sy1 = (y1 - c.y) * c.z + 540;
    return sx1 > -40 && sx0 < 1960 && sy1 > -40 && sy0 < 1120;
  }
  pan(n, dy = 0) { this.ox = this.base + n * PANEL_STEP; this.oy = this.baseY + dy; return this; }
  at(dx = 0, dy = 0) { this.ox = this.base + dx; this.oy = this.baseY + dy; return this; }
  world() { this.ox = 0; this.oy = 0; return this; }
  // 透明度：出现淡入（可选）与 out 淡出
  alpha(o) {
    let a = o.op ?? 1;
    if (o.out != null) a *= 1 - prog(this.t, o.out, o.outDur ?? .5);
    if (o.fadeIn) a *= prog(this.t, o.at ?? 0, o.fadeIn);
    return a;
  }
  group(o, body) {
    const x = this.ox + (o.x || 0), y = this.oy + (o.y || 0);
    const s = o.s ?? 1, r = o.rot || 0, a = this.alpha(o);
    let tr = `translate(${f1(x)} ${f1(y)})`;
    if (r) tr += ` rotate(${f1(r)})`;
    if (s !== 1) tr += ` scale(${s.toFixed(3)})`;
    // 不用 opacity（会建图层，画面外的图层会让 resvg 崩溃），改用可继承的 fill/stroke-opacity
    return `<g transform="${tr}"${a < 1 ? ` fill-opacity="${a.toFixed(3)}" stroke-opacity="${a.toFixed(3)}"` : ''}>${body}</g>`;
  }
  // 逐笔画出：o = {at, dur, x, y, s, rot, color, w, out, op, fillDelay}
  draw(shapes, o = {}) {
    const t = this.t, at = o.at ?? 0;
    if (t < at) return;
    if (this.alpha(o) <= 0.001) return;
    const list = [shapes].flat(9).filter(Boolean);
    const color = o.color || C.ink, w = o.w ?? 4.2;
    const rs = list.map(sh => {
      const amp = sh.rough ?? o.rough ?? 1.6;
      const p = roughen(sh.pts, amp);
      return { sh, p, len: plen(p) };
    });
    if (this.cam) {
      let a0 = Infinity, b0 = Infinity, a1 = -Infinity, b1 = -Infinity;
      for (const { p } of rs) for (const [px, py] of p) { if (px < a0) a0 = px; if (px > a1) a1 = px; if (py < b0) b0 = py; if (py > b1) b1 = py; }
      const sc = o.s ?? 1, gx = this.ox + (o.x || 0), gy = this.oy + (o.y || 0), m = o.rot ? Math.max(a1 - a0, b1 - b0) * sc : 0;
      if (!this.visible(gx + a0 * sc - m - 10, gy + b0 * sc - m - 10, gx + a1 * sc + m + 10, gy + b1 * sc + m + 10)) return;
    }
    const alpha = this.alpha(o);
    const total = rs.reduce((s, r) => s + r.len, 0) || 1;
    const dur = o.dur ?? clamp(total / 900, .35, 2.2);
    const pr = o.instant ? 1 : ease(prog(t, at, dur));
    let budget = pr * total;
    const fa = o.instant ? 1 : prog(t, at + dur * (o.fillDelay ?? .7), .4);
    let fills = '', strokes = '';
    for (const { sh, p, len } of rs) {
      if (sh.fill && fa > 0) {
        const fp = sh.closed ? p : roughen(sh.pts, 0);
        const off = sh.noShift ? 0 : 3.5;
        fills += `<polygon points="${ptsStr(fp.map(q => [q[0] + off, q[1] + off * .7]))}" fill="${sh.fill}" fill-opacity="${(fa * (sh.fop ?? 1) * alpha).toFixed(3)}" stroke="none"/>`;
      }
      if (budget <= 0 || sh.noStroke) { budget -= len; continue; }
      const q = budget >= len ? p : cut(p, budget);
      budget -= len;
      if (q.length < 2) continue;
      const sw = sh.w ?? w, sc = sh.color || color;
      strokes += `<polyline points="${ptsStr(q)}" fill="none" stroke="${sc}" stroke-width="${f1(sw)}" stroke-linecap="round" stroke-linejoin="round"${(sh.op ?? 1) * alpha < 1 ? ` stroke-opacity="${((sh.op ?? 1) * alpha).toFixed(3)}"` : ''}${sh.dash ? ` stroke-dasharray="${sh.dash}"` : ''}/>`;
    }
    this.buf.push(this.group(o, fills + strokes));
  }
  // 手写文字（从左到右显现）
  text(str, x, y, o = {}) {
    const t = this.t, at = o.at ?? 0;
    if (t < at || this.alpha(o) <= 0.001) return;
    const size = o.size ?? 44, anchor = o.anchor || 'start', font = o.font || FONT_HAND;
    const w = measure(str, size, font), x0 = anchor === 'middle' ? x - w / 2 : anchor === 'end' ? x - w : x;
    if (!this.visible(this.ox + x0 - 20, this.oy + y - size * 1.3, this.ox + x0 + w + 20, this.oy + y + size * .5)) return;
    const dur = o.dur ?? clamp(str.length * .075, .35, 1.8);
    const pr = o.instant ? 1 : prog(t, at, dur);
    const id = `c${CLIP++}`;
    const clip = pr < 1 ? `<clipPath id="${id}"><rect x="${f1(x0 - 12)}" y="${f1(y - size * 1.2)}" width="${f1((w + 24) * pr)}" height="${f1(size * 1.7)}"/></clipPath>` : '';
    const inner = textBody(str, size, font, o.color || C.ink, x0, y);
    let body = pr < 1 ? `${clip}<g clip-path="url(#${id})">${inner}</g>` : inner;
    if (o.halo) body = textBody(str, size, font, o.halo, x0, y).replace('<g ', `<g stroke="${o.halo}" stroke-width="${o.haloW ?? 10}" stroke-linejoin="round" `) + body;
    this.buf.push(this.group({ ...o, x: 0, y: 0, s: 1, rot: 0 }, o.rot ? `<g transform="rotate(${o.rot} ${f1(x)} ${f1(y)})">${body}</g>` : body));
  }
  // 一行多色文字：parts = [[文字, 颜色], ...]，依次写出
  textRow(parts, x, y, o = {}) {
    const size = o.size ?? 44, font = o.font || FONT_HAND, gap = o.gap ?? size * .25;
    const ws = parts.map(([s]) => measure(s, size, font));
    const total = ws.reduce((a, b) => a + b, 0) + gap * (parts.length - 1);
    let cx = o.anchor === 'middle' ? x - total / 2 : x, at = o.at ?? 0;
    parts.forEach(([s, col, extra = {}], i) => {
      const d = o.each ?? clamp(s.length * .075, .3, 1.4);
      this.text(s, cx, y, { ...o, anchor: 'start', color: col, at: extra.at ?? at, dur: d, ...extra });
      at = (extra.at ?? at) + d; cx += ws[i] + gap;
    });
    return total;
  }
  raw(svg, o = {}) { if (this.t >= (o.at ?? 0) && this.alpha(o) > 0) this.buf.push(this.group(o, svg)); }
  svg() { return this.buf.join(''); }
}

// ---------------------------------------------------------------- 角色：圆头小人
// pose: {la:[上臂角,前臂相对角], ra, ll:[大腿角,小腿相对角], rl, mood, tilt, hair, eyes}
// 角度以"竖直向下"为 0，向身体外侧为正（度）
export const POSES = {
  stand: { la: [14, 4], ra: [14, 4], ll: [9, 0], rl: [9, 0] },
  happy: { la: [135, 15], ra: [135, 15], ll: [14, 0], rl: [14, 0], mood: 'grin' },
  wave: { la: [14, 4], ra: [125, 30], ll: [9, 0], rl: [9, 0], mood: 'smile' },
  point: { la: [14, 4], ra: [98, 0], ll: [9, 0], rl: [9, 0], mood: 'smile' },
  pointUp: { la: [14, 4], ra: [130, 25], ll: [9, 0], rl: [9, 0], mood: 'smile' },
  shrug: { la: [55, -95], ra: [55, -95], ll: [9, 0], rl: [9, 0], mood: 'flat' },
  sad: { la: [6, 0], ra: [6, 0], ll: [5, 0], rl: [5, 0], mood: 'sad', tilt: 12 },
  think: { la: [14, 4], ra: [30, -140], ll: [9, 0], rl: [9, 0], mood: 'flat' },
  hips: { la: [45, -100], ra: [45, -100], ll: [12, 0], rl: [12, 0], mood: 'smile' },
  angry: { la: [35, -120], ra: [35, -120], ll: [14, 0], rl: [14, 0], mood: 'angry' },
  hold: { la: [40, -70], ra: [40, -70], ll: [9, 0], rl: [9, 0], mood: 'smile' },
  sitR: { la: [25, -60], ra: [25, -60], ll: [-90, 90], rl: [-80, 80], mood: 'smile' },
  slump: { la: [-30, 0], ra: [30, 0], ll: [-90, 90], rl: [-82, 82], mood: 'flat', tilt: 10 },
};
export function walkPose(ph, mood = 'smile') {
  const s = Math.sin(ph) * 24;
  return { la: [12 + s * .6, 8], ra: [12 - s * .6, 8], ll: [6 + s, Math.max(0, -s) * .6], rl: [6 - s, Math.max(0, s) * .6], mood };
}
function limb(x, y, side, a1, a2, l1, l2) {
  const r1 = a1 * Math.PI / 180, r2 = (a1 + a2) * Math.PI / 180;
  const ex = x + side * Math.sin(r1) * l1, ey = y + Math.cos(r1) * l1;
  return [[x, y], [ex, ey], [ex + side * Math.sin(r2) * l2, ey + Math.cos(r2) * l2]];
}
export function person(pose = 'stand', o = {}) {
  const P = typeof pose === 'string' ? POSES[pose] : pose;
  const mood = o.mood || P.mood || 'smile', tilt = (P.tilt || 0) * Math.PI / 180;
  const color = o.color || C.ink;
  const hx = Math.sin(tilt) * 30, hy = -192 + (1 - Math.cos(tilt)) * 20;
  const sh = [];
  sh.push(circ(hx, hy, 31, 31, { fill: o.skin || C.white, fop: 1, noShift: true }));
  // 头发小卷
  if (o.hair !== false) sh.push(path(`M${hx - 6} ${hy - 32} q6 -16 16 -8 q-8 -2 -6 8`, { w: 3.5 })[0]);
  const ex = 11, ey = hy - 4;
  if (P.eyes === 'closed' || o.eyes === 'closed') { sh.push(L(hx - ex - 5, ey, hx - ex + 4, ey, { w: 3 }), L(hx + ex - 4, ey, hx + ex + 5, ey, { w: 3 })); }
  else { sh.push(dot(hx - ex, ey, 3.6, color), dot(hx + ex, ey, 3.6, color)); }
  const my = hy + 13;
  if (mood === 'smile') sh.push(arc(hx, my - 8, 12, 30, 150, { w: 3.2 }));
  else if (mood === 'grin') sh.push(path(`M${hx - 13} ${my - 2} Q${hx} ${my + 14} ${hx + 13} ${my - 2} Z`, { w: 3.2, fill: C.white })[0]);
  else if (mood === 'sad') sh.push(arc(hx, my + 10, 11, 215, 325, { w: 3.2 }));
  else if (mood === 'o') sh.push(circ(hx, my + 2, 5, 6, { w: 3 }));
  else if (mood === 'angry') { sh.push(L(hx - 9, my + 3, hx + 9, my + 3, { w: 3.2 }), L(hx - 19, ey - 12, hx - 5, ey - 7, { w: 3 }), L(hx + 19, ey - 12, hx + 5, ey - 7, { w: 3 })); }
  else sh.push(L(hx - 8, my + 2, hx + 8, my + 2, { w: 3.2 }));
  // 身体
  const nx = Math.sin(tilt) * 4;
  sh.push(L(nx, -161, 0, -80));
  sh.push(poly(limb(0, -146, -1, P.la[0], P.la[1], 48, 44)));
  sh.push(poly(limb(0, -146, 1, P.ra[0], P.ra[1], 48, 44)));
  sh.push(poly(limb(0, -80, -1, P.ll[0], P.ll[1], 41, 41)));
  sh.push(poly(limb(0, -80, 1, P.rl[0], P.rl[1], 41, 41)));
  return sh;
}

// ---------------------------------------------------------------- 常用物件（局部坐标，大约 ±100）
export const OBJ = {
  house: (o = {}) => [rect(-110, -120, 220, 120, { fill: o.fill || C.sand }), poly([[-130, -112], [0, -210], [130, -112]], { closed: false }), closed([[-128, -112], [0, -208], [128, -112]], { fill: C.pink, noStroke: true }), rect(-25, -70, 50, 70, { fill: C.white }), rect(50, -95, 40, 35, { fill: C.sky }), rect(-90, -95, 40, 35, { fill: C.sky }), L(70, -95, 70, -60, { w: 2.5 }), L(-70, -95, -70, -60, { w: 2.5 })],
  mug: (o = {}) => [path('M-45 -55 L-38 45 Q0 58 38 45 L45 -55 Z', { fill: o.fill || C.white })[0], path('M44 -30 Q85 -28 78 5 Q72 30 40 25')[0]],
  steam: () => path('M-20 -70 q-12 -18 0 -36 q12 -18 0 -36 M5 -75 q-12 -18 0 -36 q12 -18 0 -36 M30 -70 q-12 -18 0 -36 q12 -18 0 -36', { w: 3, color: C.gray }),
  sock: (o = {}) => path('M-15 -60 L15 -60 L15 10 Q15 40 45 40 Q60 55 45 65 L-5 65 Q-25 60 -18 35 Z', { fill: o.fill || C.sky }),
  gear: (r = 90, teeth = 10, o = {}) => {
    const pts = [];
    for (let i = 0; i < teeth; i++) {
      const a = i / teeth * Math.PI * 2, da = Math.PI / teeth;
      for (const [aa, rr] of [[a - da * .5, r], [a - da * .3, r * 1.22], [a + da * .3, r * 1.22], [a + da * .5, r]]) pts.push([Math.cos(aa) * rr, Math.sin(aa) * rr]);
      const a2 = a + da * .5, a3 = a + da * 1.5;
      for (let k = 1; k < 4; k++) { const aa = a2 + (a3 - a2) * k / 4; pts.push([Math.cos(aa) * r, Math.sin(aa) * r]); }
    }
    return o.hole === false ? [closed(pts, { fill: o.fill || C.soft })] : [closed(pts, { fill: o.fill || C.soft }), circ(0, 0, r * .3, r * .3, { fill: C.white })];
  },
  weed: (h = 60) => path(`M0 0 Q-4 ${-h * .5} 2 ${-h} M0 ${-h * .3} Q-18 ${-h * .5} -24 ${-h * .75} M1 ${-h * .5} Q18 ${-h * .65} 22 ${-h * .9}`, { color: C.red, w: 3.5 }),
  tomato: () => [circ(0, -14, 16, 15, { fill: C.red, color: C.red }), path('M-8 -30 L0 -24 L8 -30', { color: C.green, w: 3 })[0]],
  sprout: (h = 70) => [...path(`M0 0 V${-h}`, { color: C.green }), ...path(`M0 ${-h * .6} Q-30 ${-h * .8} -36 ${-h * .55} Q-14 ${-h * .45} 0 ${-h * .6} Z M0 ${-h * .8} Q28 ${-h} 34 ${-h * .75} Q14 ${-h * .65} 0 ${-h * .8} Z`, { color: C.green, fill: C.mint })],
  battery: (lvl = 1, o = {}) => {
    const col = lvl > .5 ? C.green : lvl > .2 ? C.yellow : C.red;
    return [rect(-70, -38, 140, 76, { r: 10 }), rect(70, -16, 14, 32), rect(-60, -28, Math.max(1, 120 * lvl), 56, { fill: col, noStroke: true, noShift: true, fop: .9 })];
  },
  checklist: (n = 4, o = {}) => {
    const sh = [rect(-90, -120, 180, 240, { r: 8, fill: o.fill || C.white })];
    for (let i = 0; i < n; i++) { const y = -80 + i * 50; sh.push(rect(-70, y - 12, 24, 24), L(-30, y, 70 - (i % 2) * 25, y, { w: 3, color: C.gray })); }
    return sh;
  },
  tick: (x = 0, y = 0, s = 1, color = C.green) => poly([[x - 10 * s, y], [x - 2 * s, y + 9 * s], [x + 14 * s, y - 13 * s]], { color, w: 5 }),
  cross: (x = 0, y = 0, s = 1, color = C.red) => [L(x - 12 * s, y - 12 * s, x + 12 * s, y + 12 * s, { color, w: 5 }), L(x + 12 * s, y - 12 * s, x - 12 * s, y + 12 * s, { color, w: 5 })],
  calendar: (o = {}) => {
    const sh = [rect(-110, -100, 220, 200, { r: 8, fill: C.white }), rect(-110, -100, 220, 44, { fill: o.top || C.red, noStroke: true, noShift: true }), L(-110, -56, 110, -56), L(-60, -112, -60, -86, { w: 6 }), L(60, -112, 60, -86, { w: 6 })];
    for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) sh.push(dot(-80 + c * 40, -30 + r * 38, 3.5, C.gray));
    return sh;
  },
  bucket: () => [path('M-90 -100 L-70 90 Q0 110 70 90 L90 -100', { fill: C.soft })[0], circ(0, -100, 90, 18, { sweep: 360, spiral: 0 }), path('M-90 -100 Q0 -190 90 -100', { w: 3 })[0]],
  toothbrush: () => [rect(-110, -8, 170, 16, { r: 8, fill: C.sky }), rect(60, -12, 60, 24, { r: 4, fill: C.white }), ...[70, 82, 94, 106].map(x => L(x, -12, x, -32, { w: 3, color: C.blue }))],
  dog: () => [path('M-60 -40 Q-60 -75 -10 -75 L50 -75 Q75 -75 75 -50 L75 -30 Q75 -15 60 -15 L-45 -15 Q-60 -15 -60 -40 Z', { fill: C.sand })[0], circ(85, -95, 32, 28, { fill: C.sand }), path('M70 -118 Q58 -140 70 -150 Q84 -138 80 -118', { fill: C.rust })[0], dot(95, -100, 3.5), dot(116, -92, 5), L(-50, -15, -55, 25), L(-25, -15, -22, 25), L(35, -15, 32, 25), L(60, -15, 65, 25), path('M-60 -60 Q-90 -80 -88 -105')[0]],
  car: (o = {}) => [path('M-150 -20 L-140 -60 L-80 -65 L-50 -110 L60 -110 L100 -65 L145 -55 L150 -20 Z', { fill: o.fill || C.sky })[0], circ(-85, -18, 26, 26, { fill: C.ink }), circ(90, -18, 26, 26, { fill: C.ink }), L(5, -110, 5, -65), path('M-75 -65 L-48 -100 L-5 -100 L-5 -65', { w: 3 })[0]],
  boat: () => [path('M-140 -40 L140 -40 L100 20 L-100 20 Z', { fill: C.white })[0], L(0, -40, 0, -190), closed([[6, -185], [100, -60], [6, -60]], { fill: C.sand }), path('M-180 40 q20 -12 40 0 q20 12 40 0 q20 -12 40 0 q20 12 40 0 q20 -12 40 0 q20 12 40 0 q20 -12 40 0 q20 12 40 0 q20 -12 40 0', { color: C.blue, w: 3.5 })[0]],
  bridge: () => [path('M-200 0 Q0 -140 200 0', { w: 5 })[0], L(-230, 0, 230, 0, { w: 5 }), ...[-150, -100, -50, 0, 50, 100, 150].map(x => L(x, 0, x, -140 * (1 - (x / 200) ** 2) + 0, { w: 3 })), L(-200, 0, -200, 60), L(200, 0, 200, 60)],
  building: () => { const sh = [rect(-70, -260, 140, 260, { fill: C.sky })]; for (let r = 0; r < 6; r++) for (let c = 0; c < 3; c++) sh.push(rect(-50 + c * 38, -235 + r * 38, 22, 24, { w: 2.5, fill: C.white })); return sh; },
  mansion: () => [rect(-140, -130, 280, 130, { fill: C.white }), closed([[-160, -130], [0, -200], [160, -130]], { fill: C.sand }), ...[-100, -50, 50, 100].map(x => L(x, -125, x, 0, { w: 3 })), rect(-20, -60, 40, 60, { fill: C.rust })],
  coin: (r = 26) => [circ(0, 0, r, r, { fill: C.yellow }), path(`M-6 -10 L0 0 L6 -10 M0 0 V12 M-8 2 H8`, { w: 3 })],
  envelope: () => [rect(-60, -40, 120, 80, { fill: C.white }), poly([[-60, -40], [0, 8], [60, -40]])],
  heart: (o = {}) => path('M0 30 Q-55 -2 -34 -26 Q-14 -44 0 -16 Q14 -44 34 -26 Q55 -2 0 30 Z', { fill: o.fill || C.red, color: o.color || C.red }),
  phone: () => [rect(-32, -60, 64, 120, { r: 10, fill: C.white }), rect(-24, -46, 48, 82, { w: 2.5, fill: C.sky }), dot(0, 48, 4)],
  book: (o = {}) => [rect(-55, -70, 110, 140, { fill: o.fill || C.sky }), L(-40, -70, -40, 70)],
  pill: (o = {}) => [path('M-40 -18 L40 -18 Q60 -18 60 0 Q60 18 40 18 L-40 18 Q-60 18 -60 0 Q-60 -18 -40 -18 Z', { fill: C.white })[0], path('M0 -18 L40 -18 Q60 -18 60 0 Q60 18 40 18 L0 18 Z', { fill: o.fill || C.green, noStroke: true })[0], L(0, -18, 0, 18)],
  bottle: () => [path('M-60 -60 L60 -60 L60 110 Q60 125 45 125 L-45 125 Q-60 125 -60 110 Z', { fill: C.sand })[0], rect(-70, -100, 140, 40, { fill: C.white }), rect(-45, -10, 90, 70, { fill: C.white, w: 3 })],
  hourglass: () => [L(-60, -100, 60, -100, { w: 6 }), L(-60, 100, 60, 100, { w: 6 }), path('M-50 -100 Q-50 -30 -8 0 Q-50 30 -50 100 M50 -100 Q50 -30 8 0 Q50 30 50 100'), closed([[-32, -50], [32, -50], [0, -8]], { fill: C.sand, noStroke: true }), closed([[-40, 95], [40, 95], [0, 60]], { fill: C.sand, noStroke: true })],
  shelf: () => { const sh = [rect(-120, -200, 240, 200, { fill: C.soft }), L(-120, -100, 120, -100)]; const cols = [C.red, C.sky, C.sand, C.mint, C.pink, C.sky, C.yellow]; for (let i = 0; i < 7; i++) sh.push(rect(-108 + i * 31, -188 + (i % 3) * 6, 24, 84 - (i % 3) * 6, { w: 2.5, fill: cols[i] })); for (let i = 0; i < 6; i++) sh.push(rect(-104 + i * 36, -90 + (i % 2) * 8, 28, 86 - (i % 2) * 8, { w: 2.5, fill: cols[6 - i] })); return sh; },
  magnifier: () => [circ(0, 0, 48, 48, { fill: C.sky, fop: .5 }), L(34, 34, 90, 90, { w: 10 })],
  tomb: () => [path('M-60 60 L-60 -30 Q-60 -90 0 -90 Q60 -90 60 -30 L60 60 Z', { fill: C.light })[0], L(-90, 60, 90, 60, { w: 5 }), L(-25, -30, 25, -30, { w: 4 }), L(0, -55, 0, 10, { w: 4 })],
  piggy: () => [circ(0, 0, 100, 72, { fill: C.pink }), circ(98, 0, 18, 22, { fill: C.pink }), dot(94, -6, 3.5), dot(102, 6, 3.5), dot(50, -25, 5), path('M-30 -68 L-10 -95 L0 -66')[0], L(-25, -72, 25, -72, { w: 6 }), L(-60, 60, -60, 90, { w: 6 }), L(50, 60, 50, 90, { w: 6 }), path('M-100 0 q-25 -10 -20 -30 q8 -10 12 4')[0]],
  rope: (sag = 0) => path(`M-200 0 Q0 ${sag} 200 0`, { w: 6, color: C.rust }),
  rock: () => path('M-80 30 L-90 -10 L-50 -50 L20 -60 L80 -30 L90 20 L50 45 L-40 48 Z', { fill: C.light }),
  clay: () => path('M-80 30 Q-100 -20 -50 -45 Q0 -70 50 -45 Q100 -20 80 30 Q40 50 0 45 Q-40 50 -80 30 Z', { fill: C.sand }),
  dumbbell: () => [L(-60, 0, 60, 0, { w: 8 }), rect(-80, -30, 22, 60, { fill: C.ink, r: 4 }), rect(58, -30, 22, 60, { fill: C.ink, r: 4 })],
  sofa: () => [rect(-150, -90, 300, 60, { r: 18, fill: C.sky }), rect(-170, -50, 340, 60, { r: 18, fill: C.sky }), L(-150, 10, -150, 40, { w: 6 }), L(150, 10, 150, 40, { w: 6 })],
  plate: () => [circ(0, 0, 60, 18, { fill: C.white, sweep: 360, spiral: 0 }), circ(0, 0, 38, 10, { sweep: 360, spiral: 0, w: 2.5 })],
  pan: () => [circ(0, 0, 55, 20, { fill: C.light, sweep: 360, spiral: 0 }), L(55, 0, 130, -10, { w: 7 })],
  faucet: () => [path('M-60 -40 L20 -40 Q50 -40 50 -10 L50 10', { w: 7 })[0], L(-60, -60, -60, -20, { w: 7 }), L(-10, -40, -10, -65, { w: 6 }), L(-30, -65, 10, -65, { w: 6 })],
  drop: (o = {}) => path('M0 -18 Q14 2 10 10 Q0 22 -10 10 Q-14 2 0 -18 Z', { fill: o.fill || C.sky, color: C.blue, w: 3 }),
  plane: () => [path('M-120 0 Q-120 -18 -90 -18 L100 -18 Q130 -12 140 0 Q130 12 100 12 L-90 12 Q-120 12 -120 0 Z', { fill: C.white })[0], closed([[-10, -14], [40, -14], [-30, -80], [-50, -80]], { fill: C.sky }), closed([[-10, 10], [40, 10], [-30, 70], [-50, 70]], { fill: C.sky }), closed([[-100, -14], [-80, -14], [-110, -50], [-122, -50]], { fill: C.sky })],
  trophy: () => [path('M-50 -80 L50 -80 Q50 -10 0 0 Q-50 -10 -50 -80 Z', { fill: C.yellow })[0], path('M-50 -65 Q-85 -60 -70 -35 Q-60 -22 -42 -28 M50 -65 Q85 -60 70 -35 Q60 -22 42 -28', { w: 3.5 }), L(0, 0, 0, 30), rect(-35, 30, 70, 20, { fill: C.rust })],
  camera: () => [rect(-60, -40, 120, 80, { r: 8, fill: C.light }), rect(-25, -55, 50, 15), circ(0, 0, 26, 26, { fill: C.white }), circ(0, 0, 12, 12, { fill: C.ink })],
  ring: () => [circ(0, 0, 30, 30, { w: 5, color: C.yellow }), closed([[-12, -30], [12, -30], [0, -48]], { fill: C.sky })],
  party: () => [closed([[-30, 40], [30, 40], [0, -50]], { fill: C.yellow }), dot(0, -54, 8, C.red), ...[-20, 0, 20].map(x => dot(x, 10 + Math.abs(x) * .5, 4, C.red))],
  bed: () => [rect(-150, -40, 300, 50, { fill: C.sky }), rect(-150, -90, 30, 100, { fill: C.rust }), rect(-115, -70, 60, 30, { r: 10, fill: C.white }), L(-150, 10, -150, 40, { w: 6 }), L(150, 10, 150, 40, { w: 6 })],
  laptop: () => [rect(-80, -100, 160, 100, { r: 6, fill: C.sky }), path('M-100 0 L100 0 L115 18 L-115 18 Z', { fill: C.light })[0]],
  guitar: () => [circ(0, 30, 48, 44, { fill: C.sand }), circ(0, -30, 36, 32, { fill: C.sand }), circ(0, 20, 12, 12, { fill: C.ink }), rect(-6, -160, 12, 110, { fill: C.rust }), rect(-12, -190, 24, 32, { fill: C.rust })],
  scale: () => [L(0, -150, 0, 60, { w: 6 }), L(-180, -130, 180, -130, { w: 5 }), closed([[-40, 60], [40, 60], [0, 30]], { fill: C.light }), L(-180, -130, -220, -40, { w: 2.5 }), L(-180, -130, -140, -40, { w: 2.5 }), L(180, -130, 140, -40, { w: 2.5 }), L(180, -130, 220, -40, { w: 2.5 }), path('M-235 -40 Q-180 0 -125 -40 Z', { fill: C.soft })[0], path('M125 -40 Q180 0 235 -40 Z', { fill: C.soft })[0]],
  sun: () => [circ(0, 0, 40, 40, { fill: C.yellow, color: C.rust }), ...Array.from({ length: 8 }, (_, i) => { const a = i * Math.PI / 4; return L(Math.cos(a) * 55, Math.sin(a) * 55, Math.cos(a) * 75, Math.sin(a) * 75, { color: C.rust, w: 4 }); })],
  cloud: (o = {}) => path('M-70 20 Q-95 20 -90 -5 Q-88 -30 -55 -25 Q-45 -60 -5 -55 Q30 -70 50 -35 Q90 -40 88 -5 Q90 20 60 20 Z', { fill: o.fill || C.white, color: o.color || C.ink }),
  bubble: (w = 260, h = 90, o = {}) => path(`M${-w / 2} ${-h / 2} H${w / 2} Q${w / 2 + 14} ${-h / 2} ${w / 2 + 14} ${-h / 2 + 14} V${h / 2 - 14} Q${w / 2 + 14} ${h / 2} ${w / 2} ${h / 2} H${-w / 2 + 50} L${-w / 2 + 20} ${h / 2 + 30} L${-w / 2 + 28} ${h / 2} H${-w / 2} Q${-w / 2 - 14} ${h / 2} ${-w / 2 - 14} ${h / 2 - 14} V${-h / 2 + 14} Q${-w / 2 - 14} ${-h / 2} ${-w / 2} ${-h / 2} Z`, { fill: o.fill || C.white, w: 3 }),
  toolbox: () => [rect(-130, -60, 260, 120, { r: 8, fill: C.red, color: C.ink }), path('M-50 -60 L-50 -90 L50 -90 L50 -60', { w: 6 })[0], L(-130, -20, 130, -20)],
  wrench: () => path('M-80 8 L40 8 Q50 30 75 28 Q95 20 92 0 L75 6 L68 -6 L80 -22 Q55 -32 42 -8 L-80 -8 Q-90 0 -80 8 Z', { fill: C.light }),
  oilcan: () => [path('M-50 40 L-40 -20 L40 -20 L50 40 Z', { fill: C.yellow })[0], path('M40 -10 L110 -50 L115 -42 L48 5', { w: 4 })[0], path('M-40 -10 Q-80 -20 -70 20 Q-65 35 -48 30', { w: 4 })[0]],
  clock: () => [circ(0, 0, 60, 60, { fill: C.white }), L(0, 0, 0, -38, { w: 5 }), L(0, 0, 28, 10, { w: 5 })],
  hammer: () => [rect(-10, -20, 20, 140, { fill: C.rust }), path('M-60 -40 L50 -40 L60 -20 L50 0 L-60 0 Q-70 -20 -60 -40 Z', { fill: C.light })[0]],
  brick: (o = {}) => rect(-40, -18, 80, 36, { fill: o.fill || C.rust, fop: .55 }),
  flag: () => [L(0, 0, 0, -140, { w: 5 }), path('M0 -140 Q40 -155 80 -135 Q120 -118 150 -130 L150 -75 Q110 -63 80 -80 Q40 -100 0 -85 Z', { fill: C.green })[0]],
  stage: () => [rect(-200, -10, 400, 40, { fill: C.rust }), L(-200, 30, -200, 60), L(200, 30, 200, 60)],
  mic: () => [L(0, 0, 0, -120, { w: 4 }), circ(0, -135, 14, 18, { fill: C.ink })],
  note: () => [circ(-20, 30, 16, 12, { fill: C.ink }), L(-5, 28, -5, -50, { w: 4 }), path('M-5 -50 Q20 -40 25 -15', { w: 4 })[0]],
};

// ---------------------------------------------------------------- 坐标图
// 返回绘制坐标轴的形状 + 把 (u,v)∈[0,1]² 映射到局部坐标的函数
export function axes(x, y, w, h) {
  const map = (u, v) => [x + u * w, y + h - v * h];
  return { map, shapes: [...arrow(x, y + h, x + w + 30, y + h, { head: 18 }), ...arrow(x, y + h, x, y - 30, { head: 18 })] };
}
export function curve(map, fn, u0 = 0, u1 = 1, n = 120, o = {}) {
  const pts = [];
  for (let i = 0; i <= n; i++) { const u = u0 + (u1 - u0) * i / n; pts.push(map(u, fn(u))); }
  return S(pts, o);
}
