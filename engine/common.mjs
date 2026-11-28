// common.mjs —— 场景通用小工具
import { C, path, L, rect, circ, dot, measure, clamp, prog, ease, FONT_HAND, OBJ } from './lib.mjs';

// 标题：居中手写 + 黄色下划线
export function heading(c, parts, at, o = {}) {
  const size = o.size ?? 66, y = o.y ?? 140, x = o.x ?? 960;
  const arr = typeof parts === 'string' ? [[parts, o.color ?? C.ink]] : parts;
  const w = c.textRow(arr, x, y, { at, size, anchor: o.anchor ?? 'middle', out: o.out, each: o.each });
  const len = arr.reduce((s, [t]) => s + t.length, 0);
  const x0 = (o.anchor === 'start' ? x : x - w / 2) - 10, x1 = x0 + w + 20;
  if (o.under !== false) c.draw(path(`M${x0} ${y + 24} Q${(x0 + x1) / 2} ${y + 34} ${x1} ${y + 20}`), { at: at + clamp(len * .075, .4, 1.6), dur: .5, color: o.uc ?? C.yellow, w: 7, out: o.out });
  return w;
}
export const label = (c, s, x, y, at, o = {}) => c.text(s, x, y, { at, size: 36, anchor: 'middle', ...o });
// 圆圈序号
export function badge(c, n, x, y, at, o = {}) {
  c.draw(circ(x, y, 30, 30, { fill: o.fill ?? C.yellow }), { at, dur: .4, out: o.out });
  c.text(String(n), x, y + 14, { at: at + .2, size: 40, anchor: 'middle', out: o.out, dur: .2 });
}
// 圆角卡片
export const card = (x, y, w, h, fill = C.white, o = {}) => rect(x, y, w, h, { r: 14, fill, ...o });
// 小人头顶的符号
export const mark = (c, s, x, y, at, o = {}) => c.text(s, x, y, { at, size: o.size ?? 56, anchor: 'middle', color: o.color ?? C.red, dur: .2, ...o });
// 漂浮的小点（灰尘、锈屑）
export function flakes(c, at, n, fn, period = 2.4, o = {}) {
  const t = c.t;
  if (t < at) return;
  for (let i = 0; i < n; i++) {
    const t0 = at + i * period / n;
    if (t < t0 || (o.until != null && t > o.until + period)) continue;
    const k = ((t - t0) / period) % 1;
    if (o.until != null && t - k * period > o.until) continue;
    const [x, y, r, col] = fn(i, k);
    c.draw(dot(x, y, r, col), { instant: true, op: (1 - k) * (o.op ?? 1), out: o.out });
  }
}
// 计时器：在 [a,b] 之间均匀分配 n 个事件，返回第 i 个的时间
export const spread = (a, b, n, i) => a + (b - a) * (n <= 1 ? 0 : i / (n - 1));
export const zzz = (c, x, y, at, o = {}) => {
  const t = c.t; if (t < at) return;
  ['z', 'z', 'Z'].forEach((s, i) => { const k = ((t - at) * .6 + i / 3) % 1; c.text(s, x + i * 22 + k * 20, y - i * 26 - k * 30, { at, instant: true, size: 30 + i * 8, color: C.blue, op: 1 - k, out: o.out }); });
};
// 抖动线（表示晃动、烦躁）
export const shakeLines = (x, y, r = 40) => [path(`M${x - r} ${y - 10} q-8 10 0 20 M${x - r - 14} ${y - 16} q-10 16 0 32 M${x + r} ${y - 10} q8 10 0 20 M${x + r + 14} ${y - 16} q10 16 0 32`, { w: 3, color: C.gray })].flat();
export const sparkle = (x, y, s = 1, color = C.yellow) => [L(x, y - 18 * s, x, y + 18 * s, { color, w: 4 }), L(x - 18 * s, y, x + 18 * s, y, { color, w: 4 }), L(x - 9 * s, y - 9 * s, x + 9 * s, y + 9 * s, { color, w: 3 }), L(x + 9 * s, y - 9 * s, x - 9 * s, y + 9 * s, { color, w: 3 })];
export const smoke = (x, y) => path(`M${x - 20} ${y} q-14 -16 0 -30 q14 -14 0 -30 M${x + 8} ${y - 6} q-14 -16 0 -30 q14 -14 0 -30`, { color: C.gray, w: 4 });
export const milk = () => [path('M-30 -40 L30 -40 L30 60 L-30 60 Z', { fill: C.white })[0], path('M-30 -40 L-20 -70 L20 -70 L30 -40', { fill: C.sky })[0]];
export const shield = (o = {}) => path('M0 -60 L50 -40 Q55 20 0 60 Q-55 20 -50 -40 Z', { fill: o.fill ?? C.sky });
export const bulb = () => [path('M-30 10 Q-50 -20 -35 -45 Q-15 -75 15 -70 Q45 -60 42 -30 Q40 -5 25 12 Z', { fill: C.yellow })[0], rect(-22, 12, 46, 22, { fill: C.light })];
export const umbrella = () => [path('M-90 0 Q-85 -80 0 -85 Q85 -80 90 0 Q70 -14 45 0 Q22 -14 0 0 Q-22 -14 -45 0 Q-70 -14 -90 0 Z', { fill: C.red })[0], path('M0 0 V80 Q0 95 -16 92')[0]];
export const toggle = (on) => [rect(-50, -24, 100, 48, { r: 24, fill: on ? C.mint : C.light }), circ(on ? 26 : -26, 0, 18, 18, { fill: C.white })];
export const eraser = () => [path('M-40 10 L0 -30 L40 -30 L0 10 Z', { fill: C.pink })[0], path('M-40 10 L-40 30 L0 30 L40 -10 L40 -30', {})[0], L(0, 10, 0, 30)];
export const mud = () => path('M-160 0 Q-120 -20 -80 -6 Q-40 -24 0 -8 Q40 -26 80 -6 Q120 -22 160 0 Q120 20 0 18 Q-120 20 -160 0 Z', { fill: '#8a6b47', color: '#5d4630' });
export const wheel = (rot = 0) => { const sh = [circ(0, 0, 70, 70, { fill: C.ink, sweep: 360, spiral: 0, rough: .5 }), circ(0, 0, 40, 40, { fill: C.light, sweep: 360, spiral: 0 })]; for (let i = 0; i < 5; i++) { const a = rot + i * Math.PI * 2 / 5; sh.push(L(0, 0, Math.cos(a) * 40, Math.sin(a) * 40, { w: 4 })); } return sh; };
export const hospital = () => [rect(-110, -150, 220, 150, { fill: C.white }), rect(-22, -125, 44, 44, { fill: C.red, noStroke: true }), rect(-8, -138, 16, 70, { fill: C.red, noStroke: true }), rect(-35, -110, 70, 16, { fill: C.red, noStroke: true }), rect(-25, -60, 50, 60, { fill: C.sky })];
export const desk = () => [L(-140, 0, 140, 0, { w: 6 }), L(-120, 0, -120, 80), L(120, 0, 120, 80)];
export const paperLines = (x, y, w, n, gap = 46) => Array.from({ length: n }, (_, i) => L(x, y + i * gap, x + w * (i % 3 === 2 ? .6 : .9), y + i * gap, { w: 3, color: C.light }));
