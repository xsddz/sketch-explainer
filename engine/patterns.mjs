// patterns.mjs —— 常用画面套路
//   新文章优先用这些拼场景；不够用时再用 lib.mjs / common.mjs 的底层接口自己画。
//   所有函数的时间参数（at / ats）一般取场景里的句子时间：T(i, 偏移) = 第 i 句开始后若干秒。
//   坐标系：每块画板 1920×1080，左上角 (0,0)；底部 y > 940 留给字幕，不要放内容。
import { C, OBJ, person, POSES, axes, curve, circ, measure } from './lib.mjs';
import { heading, badge, card } from './common.mjs';

const shapeOf = icon => {
  const s = typeof icon === 'function' ? icon() : Array.isArray(icon) ? icon : OBJ[icon]?.();
  if (!s) throw new Error(`未知图标：${icon}（可用：${Object.keys(OBJ).join(' ')}）`);
  return s;
};

// ① 标题 + 中央大图标 + 副标题（开场、章节页）
export function titleIcon(c, { title, icon, sub, at, iconAt, subAt, s = 1.6, y = 560, out }) {
  heading(c, title, at, { out });
  if (icon) c.draw(shapeOf(icon), { at: iconAt ?? at + .8, dur: .9, x: 960, y, s, out });
  if (sub) c.text(sub, 960, 860, { at: subAt ?? at + 1.6, size: 46, anchor: 'middle', color: C.gray, out });
}

// ② 一排图标 + 标签（并列的几个概念）
//   items: [{ icon, label, at?, s?, color? }]，icon 可以是 OBJ 的名字、函数或形状数组
export function iconRow(c, items, { at, y = 520, x0 = 260, x1 = 1660, s = .9, gap = .35, labelY, out } = {}) {
  items.forEach((it, i) => {
    const x = items.length === 1 ? 960 : x0 + (x1 - x0) * i / (items.length - 1);
    const t = it.at ?? at + i * gap;
    c.draw(shapeOf(it.icon), { at: t, dur: .6, x, y, s: it.s ?? s, out });
    if (it.label) c.text(it.label, x, labelY ?? y + 170, { at: t + .3, size: 40, anchor: 'middle', color: it.color ?? C.ink, out });
  });
}

// ③ 编号清单：items 为字符串或 [文字, 颜色]；ats[i] 为第 i 条出现的时间（通常就是对应句子的 T(i)）
export function bulletList(c, items, { ats, x = 300, y = 300, gap = 120, size = 48, numbered = true, out }) {
  items.forEach((it, i) => {
    const [s0, col] = Array.isArray(it) ? it : [it, C.ink];
    const yy = y + i * gap, t = ats[i];
    if (numbered) badge(c, i + 1, x, yy - size * .35, t, { out });
    else c.draw(circ(x, yy - size * .35, 9, 9, { fill: C.ink }), { at: t, dur: .2, out });
    c.text(s0, x + 55, yy, { at: t + .2, size, color: col, out });
  });
}

// ④ 左右对比两栏：left / right = { title, items[], ats[]?, at?, color?, fill? }
export function compare(c, { left, right, at, y = 260, h = 480, vs = true, out }) {
  [[left, 160], [right, 1000]].forEach(([side, x], k) => {
    if (!side) return;
    const t0 = side.at ?? at + k * .6;
    c.draw(card(x, y, 760, h, side.fill ?? (k ? C.mint : C.pink)), { at: t0, dur: .6, out });
    c.text(side.title, x + 380, y + 85, { at: t0 + .4, size: 52, anchor: 'middle', color: side.color ?? (k ? C.green : C.red), out });
    (side.items || []).forEach((s0, i) => c.text('· ' + s0, x + 60, y + 200 + i * 90, { at: side.ats?.[i] ?? t0 + .8 + i * .4, size: 42, out }));
  });
  if (vs && left && right) c.text('vs', 960, y + h / 2 + 15, { at: (right.at ?? at + .6) + .2, size: 44, anchor: 'middle', color: C.gray, out });
}

// ⑤ 趋势图：lines = [{ fn: u => v（u、v 都在 0..1）, at, dur?, color?, label?, w? }]；返回坐标映射函数 map(u, v)
export function trend(c, { at, x = 220, y = 230, w = 1450, h = 520, xLabel = '时间', yLabel = '状态', lines = [], out }) {
  const ax = axes(x, y, w, h);
  c.draw(ax.shapes, { at, dur: .9, out });
  c.text(xLabel, x + w + 20, y + h + 60, { at: at + .5, size: 38, anchor: 'end', color: C.gray, out });
  c.text(yLabel, x - 20, y - 50, { at: at + .5, size: 38, color: C.gray, out });
  for (const ln of lines) {
    const d = ln.dur ?? 2, col = ln.color ?? C.red;
    c.draw(curve(ax.map, ln.fn), { at: ln.at, dur: d, color: col, w: ln.w ?? 6, out });
    if (ln.label) { const [lx, ly] = ax.map(1, ln.fn(1)); c.text(ln.label, lx + 20, ly + 12, { at: ln.at + d, size: 38, color: col, out }); }
  }
  return ax.map;
}

// ⑥ 金句卡：一句话居中，底色卡片
export function quote(c, text, { at, y = 540, size = 64, color = C.ink, fill = C.sand, box = true, out }) {
  const w = measure(text, size) + 120;
  if (box) c.draw(card(960 - w / 2, y - size * 1.1, w, size * 2, fill), { at, dur: .6, out });
  c.text(text, 960, y + size * .25, { at: at + .5, size, anchor: 'middle', color, out });
}

// ⑦ 小人 + 对话气泡
//   poses: [[时间, 姿势名或姿势对象], ...] 按时间切换姿势；姿势名见 lib.mjs 的 POSES
export function speaker(c, { at, x = 360, y = 860, pose = 'stand', poses = [], say, sayAt, sayOut, out }) {
  let p = pose;
  for (const [t, q] of poses) if (c.t >= t) p = q;
  c.draw(person(typeof p === 'string' ? POSES[p] : p), { at, dur: 1, x, y, out });
  if (say) {
    const w = measure(say, 42) + 70, bx = x + 120 + w / 2, by = y - 330;
    c.draw(OBJ.bubble(w, 100), { at: sayAt ?? at + 1, dur: .5, x: bx, y: by, out: sayOut ?? out });
    c.text(say, bx, by + 15, { at: (sayAt ?? at + 1) + .4, size: 42, anchor: 'middle', out: sayOut ?? out });
  }
}
