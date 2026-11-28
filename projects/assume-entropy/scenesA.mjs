// scenesA.mjs —— 前半部分场景
import { C, OBJ, person, walkPose, path, L, rect, circ, dot, arc, poly, closed, arrow, tf, axes, curve, clamp, lerp, ease, easeOut, back, prog, measure, POSES } from '#engine/lib.mjs';
import { heading, label, badge, card, mark, flakes, spread, zzz, shakeLines, sparkle, smoke, milk, bulb, desk, paperLines, hospital, eraser } from '#engine/common.mjs';

const P = (name, extra = {}) => ({ ...POSES[name], ...extra });

// 第一条线（开端跃升 + 衰退）在多个场景里复用
export const AX = { x: 220, y: 230, w: 1450, h: 520 };
export const line1Fn = u => u < .15 ? .2 : u < .19 ? .2 + (u - .15) / .04 * .68 : .88 - (u - .19) * .62;
export function drawAxes(c, at, o = {}) {
  const ax = axes(AX.x, AX.y, AX.w, AX.h);
  c.draw(ax.shapes, { at, dur: o.instant ? 0 : .9, instant: o.instant, out: o.out });
  c.text('时间', AX.x + AX.w + 20, AX.y + AX.h + 60, { at: at + .5, size: 38, anchor: 'end', color: C.gray, instant: o.instant, out: o.out });
  c.text('状态', AX.x - 20, AX.y - 50, { at: at + .5, size: 38, color: C.gray, instant: o.instant, out: o.out });
  return ax.map;
}
// 绿色维护锯齿线
export const line2Fn = u => { if (u < .19) return line1Fn(u); const k = ((u - .19) / .081) % 1; return .88 - k * .07; };
const sawPts = (map, u0, u1, n = 10, hi = .88, lo = .8, rise = 0) => { const pts = []; for (let i = 0; i <= n; i++) { const u = u0 + (u1 - u0) * i / n, r = rise * (u - u0); pts.push(map(u, hi + r)); if (i < n) pts.push(map(u + (u1 - u0) / n * .92, lo + r)); } return pts; };
export { sawPts };

export const intro = {
  panels: 1,
  cams: e => [[e.S - .3, 0], [e.T(5), 0, { x: 1180, y: 480, z: 1.15, d: 2 }]],
  draw(c, e) {
    const { T, E, S } = e, t = c.t;
    c.text('生活这台机器是怎样运行的', 960, 140, { at: S + .2, size: 70, anchor: 'middle', dur: 1.6 });
    c.draw(path('M600 172 Q960 186 1320 166'), { at: S + 1.6, dur: .5, color: C.yellow, w: 7 });
    const rot = Math.max(0, t - S - 1.5) * 9;
    c.draw(OBJ.gear(150, 12, { fill: C.soft, hole: false }), { at: S + .4, dur: 1.8, x: 800, y: 540, rot });
    c.draw(OBJ.gear(72, 8, { fill: C.sand }), { at: S + 1.4, dur: 1, x: 1015, y: 395, rot: -rot * 150 / 72 + 12 });
    c.text('生活', 800, 562, { at: S + 1.8, size: 66, anchor: 'middle' });
    // 锈屑：从齿轮边缘掉落
    flakes(c, T(1), 14, (i, k) => { const a = (.15 + (i * .37) % .7) * Math.PI; return [800 + Math.cos(a) * 175, 540 + Math.sin(a) * 120 + k * 230, 5 + (i % 3), C.rust]; }, 2.6, { op: .9 });
    // 小明
    const pose = t < T(1) ? 'wave' : t < T(2) ? 'think' : t < T(3) ? P('shrug', { mood: 'o' }) : 'point';
    c.draw(person(pose), { at: S + 1, dur: 1.2, x: 300, y: 860 });
    mark(c, '?', 330, 600, T(1, .8), { out: T(2), color: C.blue });
    mark(c, '!', 330, 600, T(2, .3), { out: T(3) });
    // 简单的框架
    c.draw(rect(560, 300, 590, 480, { r: 24, dash: '16 14' }), { at: T(3, .4), dur: 1.2, color: C.blue, w: 4, out: T(5) });
    c.text('一个简单的框架', 855, 830, { at: T(3, 1), size: 40, anchor: 'middle', color: C.blue, out: T(5) });
    // 熵
    c.text('熵', 1420, 600, { at: T(5, .6), size: 230, anchor: 'middle', color: C.red, dur: .8 });
    c.draw(circ(1420, 525, 170, 160, { sweep: 380 }), { at: T(5, 1.3), dur: .8, color: C.red, w: 5 });
    c.text('Entropy', 1420, 760, { at: T(5, 1.8), size: 44, anchor: 'middle', color: C.gray });
  },
};

export const entropy = {
  panels: 2,
  cams: e => [[e.S - .3, 0], [e.T(6, .2), 1]],
  draw(c, e) {
    const { T, E, S } = e, t = c.t;
    c.pan(0);
    c.textRow([['熵', C.red], ['=', C.ink], ['无序', C.ink]], 160, 160, { at: T(0, .3), size: 72 });
    // 菜园
    c.draw(path('M520 770 Q900 760 1420 772'), { at: S, dur: .8, color: C.rust, w: 5 });
    for (let i = 0; i < 6; i++) c.draw(OBJ.sprout(80), { at: S + .4 + i * .15, dur: .5, x: 600 + i * 150, y: 768 });
    c.draw(person(t < T(2) ? 'stand' : t < T(3) ? 'hold' : P('shrug', { mood: 'o' })), { at: S + .2, x: 330, y: 860 });
    // 无序程度
    const D = t < T(1) ? 0 : t < T(2, 1) ? prog(t, T(1), E(1) - T(1)) : t < T(3) ? 1 - .85 * prog(t, T(2, 1), E(2) - T(2) - 1) : .15 + .85 * prog(t, T(3), E(3) - T(3) + 1);
    for (let i = 0; i < 16; i++) {
      const k = clamp(D * 16 - i);
      if (k <= 0) continue;
      const x = 560 + ((i * 97) % 820) + (i % 2) * 40;
      c.draw(OBJ.weed(70), { instant: true, x, y: 770, s: .3 + .7 * easeOut(k) });
    }
    c.draw(path('M560 610 Q560 585 600 585 H930 Q965 585 965 560 Q965 585 1000 585 H1330 Q1370 585 1370 610'), { at: T(1, .3), dur: .8, color: C.gray, w: 3 });
    c.text('一个系统', 965, 535, { at: T(1, .8), size: 40, anchor: 'middle', color: C.gray });
    c.draw(arrow(400, 650, 560, 700, { bend: -30, head: 24 }), { at: T(2, .6), dur: .6, color: C.green, w: 7, out: T(3) });
    c.text('能量', 470, 610, { at: T(2, 1), size: 44, anchor: 'middle', color: C.green, out: T(3) });
    c.text('停下 → 落后', 965, 890, { at: T(3, .3), size: 48, anchor: 'middle', color: C.red, out: T(4, .5) });
    // 公式
    c.textRow([['秩序', C.ink], ['=', C.ink], ['持续投入的能量', C.green], ['−', C.ink], ['熵', C.red]], 1000, 340, { at: T(5, -.3), size: 66, anchor: 'middle', each: .55 });
    c.draw(rect(470, 262, 1060, 115, { r: 18 }), { at: E(5, .1), dur: .8, color: C.blue, w: 4 });

    // ---- 三个例子
    c.pan(1);
    const box = (i, at, ttl) => { const x0 = 110 + i * 590; c.draw(card(x0, 170, 520, 580), { at, dur: .8, w: 3.5 }); c.text(ttl, x0 + 260, 240, { at: at + .5, size: 44, anchor: 'middle', color: C.gray }); return x0; };
    let x0 = box(0, T(6, .6), '房间');
    c.draw(OBJ.bed(), { at: T(7, -.4), dur: 1, x: x0 + 260, y: 560, s: .95 });
    c.draw(sparkle(x0 + 120, 380, 1), { at: T(7, .2), out: T(7, 1.5), dur: .3 });
    c.text('一周后…', x0 + 260, 700, { at: T(7, 1.4), size: 38, anchor: 'middle', color: C.red });
    [[-170, 640, -20], [150, 650, 30], [-40, 420, 70], [170, 430, -40]].forEach(([dx, y, r], i) => c.draw(OBJ.sock({ fill: [C.sky, C.pink, C.sand, C.mint][i] }), { at: T(7, 1.8 + i * .3), dur: .4, x: x0 + 260 + dx, y, s: .55, rot: r }));
    x0 = box(1, T(6, .8), '咖啡');
    const cold = prog(t, T(8, 3.2), .8);
    c.draw(OBJ.mug({ fill: C.white }), { at: T(8, -.3), dur: .8, x: x0 + 210, y: 560, s: 1.2 });
    c.draw(OBJ.mug({ fill: C.sky }), { at: T(8, 3.2), instant: true, x: x0 + 210, y: 560, s: 1.2, op: cold });
    c.draw(OBJ.steam(), { at: T(8, .3), dur: .6, x: x0 + 210, y: 520, s: 1.1, out: T(8, 2.6), outDur: .8 });
    c.draw(OBJ.phone(), { at: T(8, 1.1), dur: .5, x: x0 + 420, y: 420, s: .8, rot: Math.sin(t * 40) * (t < T(8, 2) ? 6 : 0) });
    c.text('20 分钟', x0 + 420, 560, { at: T(8, 2.1), size: 36, anchor: 'middle', color: C.gray });
    c.text('凉了', x0 + 210, 720, { at: T(8, 3.6), size: 44, anchor: 'middle', color: C.blue });
    x0 = box(2, T(6, 1), '菜园');
    c.draw(path(`M${x0 + 40} 680 Q${x0 + 260} 672 ${x0 + 480} 682`), { at: T(9, -.4), dur: .5, color: C.rust, w: 4 });
    for (let i = 0; i < 3; i++) { c.draw(OBJ.sprout(110), { at: T(9, -.1 + i * .2), dur: .5, x: x0 + 120 + i * 140, y: 678 }); c.draw(OBJ.tomato(), { at: T(9, .5 + i * .2), dur: .3, x: x0 + 140 + i * 140, y: 610 }); }
    c.text('一个月后…', x0 + 260, 330, { at: T(9, 1.6), size: 38, anchor: 'middle', color: C.red });
    for (let i = 0; i < 9; i++) c.draw(OBJ.weed(80 + (i % 3) * 20), { at: T(9, 2.2 + i * .15), dur: .35, x: x0 + 60 + i * 50, y: 680, s: 1.1 });
    c.text('不是你的错', 960, 860, { at: T(10, .2), size: 52, anchor: 'middle', out: T(11) });
    c.textRow([['但：要不要做点什么，', C.ink], ['取决于你', C.green]], 960, 860, { at: T(11, .2), size: 52, anchor: 'middle' });
  },
};

export const everyone = {
  panels: 2,
  cams: e => [[e.S - .3, 0], [e.T(3, -.2), 1]],
  draw(c, e) {
    const { T, E, S } = e, t = c.t;
    c.pan(0);
    heading(c, '每个人都逃不过熵', T(0, -.6), { size: 64 });
    c.draw(OBJ.mansion(), { at: T(0, .4), dur: 1.2, x: 380, y: 660 });
    label(c, '亿万富翁', 380, 750, T(0, 1.2), { size: 42 });
    c.draw(OBJ.building(), { at: T(1, -.2), dur: 1.2, x: 900, y: 700 });
    label(c, '大公司', 900, 790, T(1, .6), { size: 42 });
    // 客户走出去，又被钱拉回来
    const back2 = prog(t, T(1, 4), 1.8), out2 = prog(t, T(1, 1.2), 2.2);
    for (let i = 0; i < 3; i++) {
      const x = 990 + 40 * i + 180 * (out2 - back2) + i * 20, ph = t * 7 + i;
      if (t > T(1, 1)) c.draw(person(walkPose(out2 < 1 || (back2 > 0 && back2 < 1) ? ph : 0, back2 > 0 ? 'smile' : 'flat'), { hair: false }), { instant: true, x, y: 700, s: .42 });
    }
    for (let i = 0; i < 4; i++) { const k = prog(t, T(1, 3.6 + i * .3), .8); if (k > 0 && k < 1) c.draw(OBJ.coin(18), { instant: true, x: 960 + k * 200, y: 520 - Math.sin(k * Math.PI) * 80 }); }
    c.text('流失 → 再花钱抢回', 1200, 380, { at: T(1, 4.5), size: 34, anchor: 'middle', color: C.red });
    c.draw(OBJ.bridge(), { at: T(2, -.2), dur: 1.2, x: 1560, y: 640, s: .85 });
    label(c, '政府', 1560, 750, T(2, .5), { size: 42 });
    // 锈斑
    const rust = [[300, 600], [460, 560], [420, 640], [850, 520], [950, 600], [880, 420], [1470, 610], [1650, 600], [1560, 560]];
    rust.forEach(([x, y], i) => c.draw(circ(x, y, 7 + (i % 3) * 3, 6 + (i % 2) * 3, { fill: C.rust, color: C.rust, w: 2 }), { at: T(i < 3 ? 0 : i < 6 ? 1 : 2, 2 + (i % 3) * .5), dur: .3 }));
    c.text('× 10', 1700, 470, { at: T(2, 3), size: 64, anchor: 'middle', color: C.red });
    for (let i = 0; i < 4; i++) c.draw(OBJ.coin(20), { at: T(2, 3.3 + i * .15), dur: .2, x: 1790, y: 480 - i * 18 });

    c.pan(1);
    c.textRow([['假设', C.ink], ['熵', C.red]], 960, 240, { at: T(3, 1.6), size: 120, anchor: 'middle', each: .6 });
    c.draw(path('M790 285 Q960 300 1130 280'), { at: T(3, 2.6), dur: .5, color: C.yellow, w: 9 });
    c.draw(OBJ.hourglass(), { at: T(4, 0), dur: 1, x: 330, y: 540, rot: t > T(4, 1.2) ? Math.min(180, (t - T(4, 1.2)) * 240) : 0 });
    label(c, '一切都会衰退', 330, 730, T(4, .8), { size: 42 });
    c.draw(OBJ.clock(), { at: T(5, .2), dur: .6, x: 800, y: 440, s: .75 });
    c.draw(OBJ.battery(.9), { at: T(5, .9), dur: .6, x: 980, y: 440, s: .7 });
    c.draw(OBJ.coin(42), { at: T(5, 1.6), dur: .5, x: 1160, y: 440 });
    ['时间', '精力', '资源'].forEach((s, i) => label(c, s, 800 + i * 180, 540, T(5, .6 + i * .7), { size: 34, color: C.gray }));
    c.draw([arrow(800, 570, 950, 640), arrow(980, 570, 980, 640), arrow(1160, 570, 1010, 640)], { at: T(5, 2.4), dur: .7, color: C.green, w: 5 });
    c.draw(OBJ.heart(), { at: T(5, 2.9), dur: .5, x: 980, y: 690, s: 1.1 });
    label(c, '重要的东西', 980, 790, T(5, 3.2), { size: 40, color: C.green });
    c.draw(person(t < T(7) ? 'shrug' : 'happy'), { at: T(6, 0), dur: 1, x: 1580, y: 840 });
    c.draw(OBJ.bubble(300, 100), { at: T(6, 1.4), dur: .6, x: 1660, y: 460 });
    c.text('预料之中', 1660, 476, { at: T(6, 1.8), size: 44, anchor: 'middle' });
    c.text('意外更少', 1660, 330, { at: T(7, 1.5), size: 48, anchor: 'middle', color: C.green });
  },
};

export const line1 = {
  panels: 2,
  cams: e => [[e.S - .3, 0], [e.T(8, -.3), 1]],
  draw(c, e) {
    const { T, E, S } = e, t = c.t;
    c.pan(0);
    const map = drawAxes(c, T(0, -.6));
    c.text('第一条线', 1640, 170, { at: T(0, .2), size: 48, anchor: 'end', color: C.red });
    c.draw(curve(map, line1Fn, 0, .19, 40), { at: T(1, 1.4), dur: 1.2, color: C.red, w: 7 });
    c.draw(curve(map, line1Fn, .19, 1, 120), { at: T(3, -.2), dur: E(5) - T(3) + .2, color: C.red, w: 7 });
    // 开端的图标
    [['ring', 300, 380, .9], ['house', 420, 560, .38], ['flag', 300, 610, .45], ['envelope', 420, 380, .55]].forEach(([k, x, y, s], i) => c.draw(OBJ[k](), { at: T(1, .2 + i * .35), dur: .5, x, y, s }));
    c.text('开始！', 520, 255, { at: T(2, .2), size: 52, color: C.red });
    c.draw(OBJ.camera(), { at: T(2, 1.4), dur: .5, x: 900, y: 190, s: .7, out: T(6) });
    c.draw([sparkle(970, 140, 1.1), sparkle(840, 130, .7)], { at: T(2, 1.9), dur: .3, out: T(2, 3.5) });
    c.draw(OBJ.party(), { at: T(2, 2.4), dur: .4, x: 730, y: 190, s: .8, out: T(6) });
    // 衰退线上的“无人庆祝”
    [[.36, 'heart', '约会十年', 3, .5], [.58, 'oilcan', '第40次换机油', 4, .55], [.8, 'envelope', '每天回客服邮件', 5, .6]].forEach(([u, k, s, ci, sc], i) => {
      const [x, y] = map(u, line1Fn(u));
      c.draw(OBJ[k](), { at: T(ci, .3), dur: .5, x, y: y - 80, s: sc });
      c.text(s, x, y + 60, { at: T(ci, .7), size: 34, anchor: 'middle', color: C.gray });
      c.draw(OBJ.party(), { at: T(ci, 1.3), dur: .3, x: x + 70, y: y - 120, s: .35 });
      c.draw(OBJ.cross(x + 70, y - 122, 1.1), { at: T(ci, 1.6), dur: .3 });
    });
    c.draw(OBJ.trophy(), { at: T(6, .2), dur: .6, x: 610, y: 480, s: .7 });
    c.text('造桥的人', 610, 550, { at: T(6, .6), size: 32, anchor: 'middle' });
    const [ix, iy] = map(.95, line1Fn(.95));
    c.draw(person('stand', { mood: 'flat' }), { at: T(6, 1.8), dur: .6, x: ix, y: iy - 20, s: .4 });
    c.text('检修员？', ix, iy - 140, { at: T(6, 2.4), size: 32, anchor: 'middle', color: C.gray });
    // 放大镜扫过
    const mk = prog(t, T(7, .2), 2.2), mu = .25 + .6 * ease(mk);
    const [mx, my] = map(mu, line1Fn(mu));
    c.draw(OBJ.magnifier(), { at: T(7), dur: .4, x: mx, y: my, s: 1.2, out: T(8) });
    c.text('为什么忽视下滑？', 1200, 470, { at: T(7, .8), size: 50, anchor: 'middle', color: C.red });
    // ---- 三个原因
    c.pan(1);
    const cols = [330, 960, 1590];
    badge(c, 1, cols[0] - 170, 205, T(8, .1)); c.text('爱开端', cols[0] - 120, 222, { at: T(8, .3), size: 50 });
    badge(c, 2, cols[1] - 220, 205, T(9, .1)); c.text('看不见渐变', cols[1] - 170, 222, { at: T(9, .3), size: 50 });
    badge(c, 3, cols[2] - 140, 205, T(12, .1)); c.text('太乐观', cols[2] - 90, 222, { at: T(12, .3), size: 50 });
    c.draw(OBJ.party(), { at: T(8, .7), dur: .5, x: cols[0], y: 470, s: 2.2 });
    c.draw([sparkle(cols[0] - 120, 380, 1), sparkle(cols[0] + 120, 420, .8)], { at: T(8, 1.2), dur: .3 });
    c.text('持续……', cols[0], 690, { at: T(8, 1.6), size: 40, anchor: 'middle', color: C.gray });
    zzz(c, cols[0] + 80, 680, T(8, 2.2));
    const lvl = 1 - .88 * prog(t, T(10, .2), Math.max(1, E(10) - T(10) - 2.4));
    c.draw(OBJ.battery(1), { at: T(10, -.2), dur: .6, x: cols[1], y: 360, s: 1.2 });
    c.draw(OBJ.battery(lvl).slice(2), { at: T(10, .4), instant: true, x: cols[1], y: 360, s: 1.2 });
    c.text('6 个月', cols[1], 460, { at: T(10, .6), size: 34, anchor: 'middle', color: C.gray });
    c.draw(OBJ.car(), { at: E(10, -2.2), dur: .7, x: cols[1], y: 600, s: .7 });
    mark(c, '!', cols[1] + 120, 510, E(10, -1.2));
    const fade = prog(t, T(11, .6), Math.max(1, E(11) - T(11) - 2));
    c.draw(person('stand'), { at: T(11, -.1), dur: .5, x: cols[1] - 130, y: 870, s: .55 });
    c.draw(person('stand', { mood: fade > .8 ? 'flat' : 'smile' }), { at: T(11, .1), dur: .5, x: cols[1] + 130, y: 870, s: .55 });
    c.draw(path(`M${cols[1] - 100} 790 Q${cols[1]} 770 ${cols[1] + 100} 790`), { at: T(11, .4), instant: t > T(11, 1), dur: .5, color: C.green, w: 6 - 4 * fade, op: 1 - .75 * fade, rough: 1 + fade * 3 });
    c.text('…', cols[1], 740, { at: E(11, -1.2), size: 50, anchor: 'middle', color: C.gray });
    c.draw(person('think'), { at: T(12, .6), dur: .7, x: cols[2] - 120, y: 860 });
    c.draw(OBJ.cloud(), { at: T(12, 1.2), dur: .7, x: cols[2] + 60, y: 470, s: 1.9 });
    c.draw([dot(cols[2] - 60, 640, 8), dot(cols[2] - 30, 590, 11)], { at: T(12, 1.1), dur: .3 });
    c.draw(OBJ.house(), { at: T(12, 1.8), dur: .7, x: cols[2] + 60, y: 520, s: .45 });
    c.draw([sparkle(cols[2] - 30, 420, .7), sparkle(cols[2] + 150, 430, .9), sparkle(cols[2] + 120, 370, .5)], { at: T(12, 2.4), dur: .3 });
  },
};

export const decay = {
  panels: 3,
  cams: e => [[e.S - .3, 0], [e.T(8, -.3), 1], [e.T(11, -.3), 2]],
  draw(c, e) {
    const { T, E, S } = e, t = c.t;
    c.pan(0);
    heading(c, [['衰退', C.red], ['是默认值', C.ink]], T(0, 1.2), { size: 80, y: 150 });
    const cell = (i, at) => { const cx = 360 + (i % 3) * 600, cy = 390 + Math.floor(i / 3) * 300; c.draw(card(cx - 270, cy - 125, 540, 250, C.white), { at, dur: .6, w: 3, color: C.light }); return [cx, cy]; };
    let [x, y] = cell(0, T(1, -.2));
    c.draw(OBJ.dumbbell(), { at: T(1, .2), dur: .5, x: x - 150, y, s: .9 });
    c.draw(arrow(x - 60, y, x + 20, y), { at: T(1, 1.4), dur: .4, color: C.red, w: 5 });
    c.draw(OBJ.sofa(), { at: T(1, 2), dur: .6, x: x + 140, y: y + 30, s: .55 });
    c.text('6个月', x - 150, y + 90, { at: T(1, .8), size: 30, anchor: 'middle', color: C.gray });
    c.text('6个月', x + 140, y + 90, { at: T(1, 2.4), size: 30, anchor: 'middle', color: C.gray });
    [x, y] = cell(1, T(2, -.2));
    c.draw(OBJ.plate(), { at: T(2, .2), dur: .5, x: x - 140, y: y + 20 });
    c.draw(sparkle(x - 140, y - 40, .8), { at: T(2, .8), dur: .3 });
    c.text('周日', x - 140, y + 90, { at: T(2, .4), size: 30, anchor: 'middle', color: C.gray });
    c.draw(arrow(x - 60, y, x + 20, y), { at: T(2, 1.6), dur: .4, color: C.red, w: 5 });
    [[0, 50], [10, 25], [-8, 0]].forEach(([dx, dy], i) => c.draw(OBJ.plate(), { at: T(2, 2.1 + i * .2), dur: .3, x: x + 130 + dx, y: y + dy, s: .8 }));
    c.draw(OBJ.pan(), { at: T(2, 2.8), dur: .3, x: x + 120, y: y - 40, s: .7, rot: -10 });
    c.text('周三', x + 140, y + 90, { at: T(2, 2.2), size: 30, anchor: 'middle', color: C.gray });
    [x, y] = cell(2, T(3, -.2));
    c.draw(OBJ.faucet(), { at: T(3, .1), dur: .6, x: x - 60, y: y - 10, s: 1.1 });
    flakes(c, T(3, .8), 3, (i, k) => [x - 5, y + 10 + k * 80, 6, C.blue], 1.2);
    c.draw(OBJ.wrench(), { at: T(3, .9), dur: .5, x: x + 140, y: y + 10, s: .7, rot: -25 });
    [x, y] = cell(3, T(4, -.2));
    c.draw(card(x - 230, y - 50, 170, 100, C.mint), { at: T(4, .1), dur: .4 });
    c.text('免费试用', x - 145, y + 12, { at: T(4, .4), size: 32, anchor: 'middle' });
    c.draw(arrow(x - 40, y, x + 40, y), { at: T(4, 1.2), dur: .3, color: C.red, w: 5 });
    for (let i = 0; i < 5; i++) c.draw(OBJ.coin(18), { at: T(4, 1.6 + i * .2), dur: .2, x: x + 100 + (i % 3) * 40, y: y + 30 - Math.floor(i / 3) * 40 });
    c.text('2 年', x + 140, y - 60, { at: T(4, 2.2), size: 32, anchor: 'middle', color: C.red });
    [x, y] = cell(4, T(5, -.2));
    const shrink = 1 - .35 * prog(t, T(5, 1), 3);
    c.draw(OBJ.piggy(), { at: T(5, .1), dur: .7, x: x - 40, y: y + 10, s: .65 * shrink });
    c.text('通胀', x + 160, y - 30, { at: T(5, .9), size: 40, anchor: 'middle', color: C.red });
    c.draw(arrow(x + 160, y - 10, x + 160, y + 70), { at: T(5, 1.3), dur: .3, color: C.red, w: 5 });
    [x, y] = cell(5, T(6, -.2));
    c.draw(OBJ.calendar(), { at: T(6, .1), dur: .6, x: x - 130, y, s: .6 });
    c.text('1月 预算', x - 130, y + 95, { at: T(6, .4), size: 30, anchor: 'middle' });
    c.draw(OBJ.calendar({ top: C.gray }), { at: T(6, 1.2), dur: .6, x: x + 130, y, s: .6 });
    c.text('4月', x + 130, y + 95, { at: T(6, 1.5), size: 30, anchor: 'middle' });
    c.draw(OBJ.cross(x + 130, y + 10, 2.5), { at: T(6, 1.9), dur: .4 });
    c.textRow([['不管', C.ink], ['≠', C.red], ['原地不动', C.ink]], 960, 890, { at: T(7, .3), size: 48, anchor: 'middle' });
    // ---- 两种房主
    c.pan(1);
    c.textRow([['区别不在房子，而在', C.ink], ['预期', C.green]], 960, 170, { at: T(10, .1), size: 62, anchor: 'middle' });
    c.draw(OBJ.house(), { at: T(8, -.3), dur: .9, x: 520, y: 700, s: .95 });
    c.text('以为：买了就完事', 520, 330, { at: T(8, .5), size: 40, anchor: 'middle', color: C.gray });
    c.draw(person('angry'), { at: T(8, 1), dur: .8, x: 790, y: 860 });
    c.draw(smoke(790, 610), { at: T(8, 2), dur: .5 });
    c.draw(OBJ.house(), { at: T(9, -.3), dur: .9, x: 1300, y: 700, s: .95 });
    c.text('知道：永远有活要干', 1300, 330, { at: T(9, .5), size: 40, anchor: 'middle', color: C.green });
    c.draw(person('wave'), { at: T(9, 1), dur: .8, x: 1570, y: 860 });
    c.draw(OBJ.wrench(), { at: T(9, 1.8), dur: .4, x: 1650, y: 640, s: .5, rot: -60 + Math.sin(t * 6) * 15 });
    // ---- 账单与合同
    c.pan(2);
    const fall = easeOut(prog(t, T(11, -.2), 1));
    c.draw([card(-130, -170, 260, 340, C.white), ...paperLines(-90, -60, 180, 5, 42)], { at: T(11, -.2), dur: .6, x: 760, y: 120 + 380 * fall, rot: (1 - fall) * 20 });
    c.text('账单', 760, 120 + 380 * fall - 100, { at: T(11, .3), size: 46, anchor: 'middle', color: C.red, instant: true });
    [['紧急！', 380, 330, 1.2], ['被背叛', 400, 650, 2.6], ['我失败了', 1160, 300, 4]].forEach(([s, bx, by, d]) => { c.draw(OBJ.bubble(220, 80), { at: T(11, d), dur: .4, x: bx, y: by }); c.text(s, bx, by + 14, { at: T(11, d + .2), size: 40, anchor: 'middle', color: C.red }); });
    c.draw([card(-160, -220, 320, 440, C.white), ...paperLines(-120, -140, 240, 8, 38)], { at: T(12, -.2), dur: .7, x: 1400, y: 540 });
    c.text('合同', 1400, 300, { at: T(12, .2), size: 46, anchor: 'middle' });
    c.draw(rect(1270, 548, 260, 40, { fill: C.yellow, fop: .55, noStroke: true }), { at: T(12, 1), dur: .4 });
    c.text('含：长期维护', 1400, 580, { at: T(12, 1.2), size: 34, anchor: 'middle', color: C.green });
    c.text('只是没人告诉你', 1400, 850, { at: T(12, 2.4), size: 44, anchor: 'middle', color: C.gray });
  },
};

export const line2 = {
  panels: 2,
  cams: e => [[e.S - .3, 0], [e.T(3, -.3), 1]],
  draw(c, e) {
    const { T, E, S } = e, t = c.t;
    c.pan(0);
    const map = drawAxes(c, S - 1, { instant: true });
    c.draw(curve(map, line1Fn, 0, 1, 160), { at: S - 1, instant: true, color: C.red, w: 7, op: .32 });
    c.text('第二条线', 1640, 170, { at: T(0, .2), size: 48, anchor: 'end', color: C.green });
    const saw = sawPts(map, .19, 1, 10);
    c.draw(poly(saw), { at: T(1, .6), dur: Math.max(3, E(1) - T(1) - .4), color: C.green, w: 7 });
    for (let i = 1; i <= 10; i++) { const u = .19 + .081 * (i - .08); const [x, y] = map(u, .8); c.draw(arrow(x, y + 70, x, y + 14, { head: 14 }), { at: T(1, .6 + (Math.max(3, E(1) - T(1) - .4)) * i / 10), dur: .25, color: C.green, w: 4 }); }
    c.text('维护', map(1, .88)[0] + 20, map(1, .88)[1] + 12, { at: E(1, -.4), size: 44, color: C.green });
    c.textRow([['不飞涨', C.gray], ['·', C.gray], ['不掉下去', C.green]], 1180, 610, { at: T(2, .3), size: 50, anchor: 'middle' });
    // ---- 普通的一天
    c.pan(1);
    c.draw(card(180, 140, 640, 780, C.white), { at: T(3, -.4), dur: .7 });
    c.text('普通的一天', 500, 205, { at: T(3, -.1), size: 44, anchor: 'middle', color: C.gray });
    const items = [['起床', 3], ['刷牙', 3], ['洗澡', 3], ['做早饭', 3], ['洗碗', 3], ['回邮件', 4], ['付账单', 4], ['去健身房（或内疚）', 4], ['回客户邮件', 5], ['改错别字', 5], ['跟伴侣聊几句', 5], ['洗衣服', 5], ['睡觉', 6]];
    const cnt = { 3: 5, 4: 3, 5: 4, 6: 1 }, idx = { 3: 0, 4: 0, 5: 0, 6: 0 };
    items.forEach(([s, ci], i) => {
      const k = idx[ci]++, at = T(ci) + (E(ci) - T(ci) - .3) * k / cnt[ci];
      const y = 262 + i * 50;
      c.draw(rect(230, y - 30, 30, 30, { w: 3 }), { at, dur: .2 });
      c.text(s, 285, y - 2, { at, size: 34, dur: .4 });
      c.draw(OBJ.tick(245, y - 16, 1.2), { at: at + .35, dur: .2 });
    });
    c.draw(path('M850 240 Q880 240 880 280 V520 Q880 560 910 560 Q880 560 880 600 V860 Q880 900 850 900'), { at: T(7, .2), dur: .8, color: C.green, w: 5, out: T(8, -.2) });
    c.text('几乎全是维护', 940, 575, { at: T(7, .8), size: 58, color: C.green, out: T(8, -.2) });
    [['building', 1150, .42, '创业'], ['book', 1400, .7, '写书'], ['laptop', 1650, .75, '发布产品']].forEach(([k, x, s, l], i) => { c.draw(OBJ[k](), { at: T(8, .5 + i * .5), dur: .5, x, y: k === 'building' ? 420 : k === 'book' ? 330 : 360, s, out: T(10) }); label(c, l, x, 470, T(8, .8 + i * .5), { size: 34, out: T(10) }); });
    c.text('真正的工作？', 1400, 190, { at: T(8, .2), size: 48, anchor: 'middle', out: T(10) });
    c.text('维护 = 妨碍？', 1400, 580, { at: T(8, 2.2), size: 44, anchor: 'middle', color: C.gray, out: T(10) });
    c.draw([arrow(1180, 650, 1620, 650, { bend: -60 }), arrow(1620, 690, 1180, 690, { bend: -60 })], { at: T(9, .2), dur: .7, color: C.red, w: 5, out: T(10) });
    c.text('说反了', 1400, 790, { at: T(9, .6), size: 56, anchor: 'middle', color: C.red, out: T(10) });
    c.textRow([['维护', C.green], ['才是真正的工作', C.ink]], 1380, 300, { at: T(10, .1), size: 60, anchor: 'middle' });
    c.textRow([['创造新东西', C.gray], ['是例外', C.gray]], 1380, 400, { at: T(10, 1.6), size: 44, anchor: 'middle' });
    c.draw(person('happy'), { at: T(11, .2), dur: .8, x: 1230, y: 860 });
    c.text('接受', 1230, 600, { at: T(11, .8), size: 40, anchor: 'middle', color: C.green });
    c.draw(person('angry'), { at: T(12, .1), dur: .6, x: 1570, y: 860, op: .55 });
    c.draw(smoke(1570, 610), { at: T(12, .6), dur: .4, op: .55 });
    c.text('烦躁 = 累', 1570, 560, { at: T(12, .9), size: 40, anchor: 'middle', color: C.red });
  },
};

export const upkeep = {
  panels: 3,
  cams: e => [[e.S - .3, 0], [e.T(5, -.3), 1], [e.T(8, -.3), 2]],
  draw(c, e) {
    const { T, E, S } = e, t = c.t;
    c.pan(0);
    heading(c, '持有成本', T(1, .6), { size: 70 });
    // 天平
    const bricks = [['遛狗', 2], ['兽医', 2], ['找人照看', 2], ['保险', 3], ['保养', 3], ['年检', 3], ['换胎', 3], ['服务器', 4], ['软件', 4], ['续费', 4], ['跟进', 4]];
    const cnt = { 2: 3, 3: 4, 4: 4 }, idx = { 2: 0, 3: 0, 4: 0 };
    const times = bricks.map(([, ci]) => { const k = idx[ci]++; return T(ci, .9) + (E(ci) - T(ci) - 1.2) * k / cnt[ci]; });
    let landed = 0; times.forEach(tt => landed += easeOut(prog(t, tt + .35, .5)));
    const ang = (-7 + landed * 2) * Math.PI / 180;
    const px = 960, py = 300, R = 380;
    const ex = R * Math.cos(ang), ey = R * Math.sin(ang);
    const Lx = px - ex, Ly = py - ey, Rx = px + ex, Ry = py + ey, hang = 250;
    const at0 = T(1, -.2);
    c.draw([L(px, py, px, 790, { w: 6 }), closed([[px - 70, 800], [px + 70, 800], [px, 760]], { fill: C.light }), circ(px, py, 10, 10, { fill: C.ink })], { at: at0, dur: .8 });
    const pan = (x, y) => [L(x, y, x - 125, y + hang, { w: 2.5 }), L(x, y, x + 125, y + hang, { w: 2.5 }), path(`M${x - 145} ${y + hang} Q${x} ${y + hang + 50} ${x + 145} ${y + hang} Z`, { fill: C.soft })[0]];
    c.draw([L(Lx, Ly, Rx, Ry, { w: 7 }), ...pan(Lx, Ly), ...pan(Rx, Ry)], { at: at0 + .5, dur: 1, instant: t > at0 + 1.6 });
    c.draw(rect(Lx - 55, Ly + hang - 70, 110, 70, { fill: C.green, fop: .5 }), { at: T(1, .9), dur: .5, instant: t > T(1, 1.5) });
    c.text('买入价', Lx, Ly + hang - 24, { at: T(1, 1.2), size: 30, anchor: 'middle', instant: t > T(1, 2) });
    bricks.forEach(([s], i) => {
      const tt = times[i]; if (t < tt) return;
      const col = i % 3, row = Math.floor(i / 3);
      const bx = Rx - 92 + col * 92, by = Ry + hang - 22 - row * 44;
      const k = easeOut(prog(t, tt, .45));
      c.draw(rect(-44, -20, 88, 40, { fill: C.red, fop: .35 }), { instant: true, x: bx, y: by - (1 - k) * 260 });
      c.text(s, bx, by - (1 - k) * 260 + 9, { instant: true, size: s.length > 3 ? 19 : s.length > 2 ? 23 : 27, anchor: 'middle' });
    });
    c.text('持有成本', Rx, Ry + hang + 80, { at: T(2, .4), size: 38, anchor: 'middle', color: C.red, instant: t > T(2, 1.2) });
    c.draw(OBJ.dog(), { at: T(2, .1), dur: .7, x: 230, y: 830, s: .9, out: T(3, -.1) });
    c.draw(OBJ.car(), { at: T(3, .1), dur: .7, x: 260, y: 830, s: .7, out: T(4, -.1) });
    c.draw(OBJ.laptop(), { at: T(4, .1), dur: .7, x: 260, y: 820, s: .9 });
    // ---- 一次 vs 分期
    c.pan(1);
    c.draw(arrow(150, 620, 1100, 620), { at: T(5, -.3), dur: .7 });
    c.text('时间', 1100, 680, { at: T(5, .1), size: 34, anchor: 'end', color: C.gray });
    c.draw(rect(190, 420, 70, 200, { fill: C.green, fop: .5 }), { at: T(5, .3), dur: .5 });
    c.text('买入：一次', 225, 390, { at: T(5, .6), size: 36, anchor: 'middle', color: C.green });
    for (let i = 0; i < 22; i++) c.draw(rect(300 + i * 36, 580, 22, 40, { fill: C.red, fop: .4, w: 2.5 }), { at: spread(T(6, .3), E(6, -.8), 22, i), dur: .15 });
    c.text('持有：小额、分散、一直都有', 700, 540, { at: T(6, 1.2), size: 36, anchor: 'middle', color: C.red });
    for (let i = 0; i < 15; i++) {
      const at = spread(T(7, .3), E(7, -1.4), 15, i), y = 860 - i * 46;
      c.draw(rect(1360, y - 40, 260, 40, { fill: [C.sky, C.mint, C.sand, C.pink][i % 4], w: 2.5 }), { at, dur: .15 });
      c.text('¥20/月', 1490, y - 10, { at, size: 26, anchor: 'middle', instant: true });
    }
    c.text('好贵！', 1700, 230, { at: E(7, -1.2), size: 60, anchor: 'middle', color: C.red });
    // ---- 副业、船、结论
    c.pan(2);
    for (let i = 0; i < 6; i++) { const x = 460 + i * 200; c.draw(i % 2 ? OBJ.laptop() : bulb(), { at: T(8, .2 + i * .3), dur: .4, x, y: 300, s: i % 2 ? .55 : .9, out: T(9, -.1) }); c.draw(path(`M${x} 350 Q${(x + 960) / 2} 520 960 600`, { w: 2, color: C.gray }), { at: T(8, .5 + i * .3), dur: .4, out: T(9, -.1) }); }
    c.draw(person('slump'), { at: T(8, 1.5), dur: .7, x: 940, y: 860, out: T(9, -.1) });
    c.text('累…', 1080, 640, { at: T(8, 2.6), size: 44, color: C.gray, out: T(9, -.1) });
    c.draw(OBJ.boat(), { at: T(9, .1), dur: 1, x: 560, y: 520, s: 1.2, out: T(10, -.1) });
    ['每月', '每月', '每月', '每月…'].forEach((s, i) => { c.draw(OBJ.coin(22), { at: T(9, 1.4 + i * .5), dur: .2, x: 960 + i * 190, y: 440, out: T(10, -.1) }); c.text(s, 960 + i * 190, 510, { at: T(9, 1.5 + i * .5), size: 34, anchor: 'middle', color: C.red, out: T(10, -.1) }); });
    c.textRow([['你不拥有它，', C.ink], ['就不用维护它', C.green]], 960, 520, { at: T(10, 1.2), size: 72, anchor: 'middle' });
    c.draw(rect(380, 420, 1160, 150, { r: 24 }), { at: E(10, -.6), dur: .7, color: C.green, w: 5 });
  },
};

export const systems = {
  panels: 4,
  cams: e => [[e.S - .3, 0], [e.T(4, -.3), 1], [e.T(9, -.3), 2], [e.T(11, -.3), 3]],
  draw(c, e) {
    const { T, E, S } = e, t = c.t;
    c.pan(0);
    heading(c, [['预期它，', C.ink], ['写进系统', C.green]], T(0, 1.4), { size: 66 });
    c.text('动力', 960, 330, { at: T(1, .1), size: 48, anchor: 'middle' });
    const lvl = 1 - .95 * prog(t, T(2, .3), Math.max(1, E(2) - T(2)));
    c.draw(OBJ.battery(1), { at: T(1, .2), dur: .7, x: 960, y: 480, s: 2.2 });
    c.draw(OBJ.battery(lvl).slice(2), { at: T(1, .6), instant: true, x: 960, y: 480, s: 2.2 });
    [['累', 600, 360], ['压力', 1330, 360], ['饿', 600, 620], ['无聊', 1330, 620]].forEach(([s, x, y], i) => { const at = spread(T(2, .1), E(2, -.6), 4, i); c.draw(OBJ.cloud({ color: C.red, fill: C.pink }), { at, dur: .4, x, y, s: .75 }); c.text(s, x, y + 12, { at: at + .2, size: 36, anchor: 'middle', color: C.red }); });
    c.draw(person(t < T(2, 2) ? 'happy' : t < T(3) ? P('stand', { mood: 'flat' }) : 'slump'), { at: T(1, .4), dur: .7, x: 300, y: 860 });
    c.textRow([['感冒第一周', C.gray], ['→', C.red], ['全线崩盘', C.red]], 1300, 860, { at: T(3, .8), size: 46, anchor: 'middle' });
    // ---- 系统机器
    c.pan(1);
    heading(c, '系统', T(4, .3), { size: 66 });
    c.draw(card(440, 250, 1040, 560, C.soft), { at: T(4, .5), dur: 1 });
    const g = [[640, 500, 85, 5, '清单'], [855, 430, 70, 6, '日程'], [1070, 530, 90, 7, '默认'], [1290, 440, 70, 8, '自动化']];
    g.forEach(([x, y, r, ci, s], i) => {
      const spin = Math.max(0, t - T(ci, 1)) * 30 * (i % 2 ? -1 : 1) * 85 / r;
      c.draw(OBJ.gear(r, Math.round(r / 9), { fill: [C.sand, C.mint, C.sky, C.pink][i] }), { at: T(ci, .2), dur: .8, x, y, rot: spin });
      c.text(s, x, 760, { at: T(ci, .5), size: 40, anchor: 'middle' });
    });
    c.draw(person(P('stand', { eyes: 'closed', mood: 'smile' })), { at: T(8, .8), dur: .6, x: 1660, y: 860 });
    zzz(c, 1700, 610, T(8, 1.5));
    // ---- 飞行员与外科医生
    c.pan(2);
    c.draw(OBJ.plane(), { at: T(9, .1), dur: .8, x: 520, y: 420, s: 1.3 });
    c.draw(OBJ.checklist(4), { at: T(9, 1), dur: .6, x: 840, y: 430, s: .75 });
    label(c, '飞行员 · 二十年', 640, 640, T(9, 1.4), { size: 40 });
    c.draw(hospital(), { at: T(9, 2.6), dur: .8, x: 1300, y: 500 });
    c.draw(OBJ.checklist(4), { at: T(9, 3.2), dur: .6, x: 1560, y: 430, s: .75 });
    label(c, '外科医生', 1420, 640, T(9, 3.4), { size: 40 });
    for (let i = 0; i < 4; i++) { c.draw(OBJ.tick(840 - 52, 430 - 60 + i * 37, .8), { at: T(9, 1.8 + i * .2), dur: .15 }); c.draw(OBJ.tick(1560 - 52, 430 - 60 + i * 37, .8), { at: T(9, 3.8 + i * .2), dur: .15 }); }
    c.textRow([['聪明人也会忘事', C.ink], ['→', C.gray], ['宁可相信清单', C.green]], 960, 820, { at: T(10, .6), size: 52, anchor: 'middle' });
    // ---- 三张清单
    c.pan(3);
    heading(c, '三张清单', T(11, .8), { size: 66 });
    const lists = [['每周', C.sand, ['开发票', '跟进客户', '发一篇文章', '看一眼数据']], ['每月', C.mint, ['给父母打电话', '备份电脑', '取消不用的订阅', '清理冰箱']], ['每年', C.sky, ['体检', '检查保险', '更新遗嘱', '给自己涨价']]];
    lists.forEach(([h, col, its], i) => {
      const x0 = 150 + i * 580, ci = 12 + i;
      c.draw(card(x0, 230, 480, 600, col), { at: T(11, 1.4 + i * .3), dur: .6, rot: 0 });
      c.text(h, x0 + 240, 310, { at: T(ci, .1), size: 54, anchor: 'middle' });
      its.forEach((s, k) => { const at = spread(T(ci, .9), E(ci, -.5), 4, k), y = 410 + k * 100; c.draw(rect(x0 + 40, y - 32, 34, 34, { w: 3, fill: C.white }), { at, dur: .2 }); c.text(s, x0 + 95, y - 2, { at, size: 36 }); });
    });
  },
};

export const meta = {
  panels: 2,
  cams: e => [[e.S - .3, 0], [e.T(4, -.3), 1]],
  draw(c, e) {
    const { T, E, S } = e, t = c.t;
    c.pan(0);
    heading(c, [['系统本身，', C.ink], ['也需要维护', C.red]], T(0, 1.6), { size: 66 });
    c.draw(OBJ.phone(), { at: T(1, .1), dur: .6, x: 400, y: 480, s: 2 });
    c.text('待办', 400, 470, { at: T(1, .5), size: 36, anchor: 'middle' });
    c.draw(path('M336 362 L376 362 M336 362 L336 400 M336 362 L372 396 M464 362 L424 362 M464 362 L464 400 M464 362 L428 396', { w: 2, color: C.gray }), { at: T(1, 1.6), dur: .6 });
    for (let i = 0; i < 8; i++) c.draw(dot(350 + (i * 37) % 100, 420 + (i * 53) % 140, 3, C.gray), { at: T(1, 2 + i * .1), dur: .1 });
    label(c, '6 周后', 400, 680, T(1, 1.2), { color: C.gray });
    c.draw([card(-110, -150, 220, 300, C.white)], { at: T(2, .1), dur: .5, x: 960, y: 470 });
    for (let i = 0; i < 6; i++) { const y = 360 + i * 46; c.draw([rect(880, y - 14, 24, 24, { w: 2.5 }), L(920, y, 1040, y, { w: 3, color: C.gray })], { at: T(2, .4 + i * .12), dur: .2 }); if (i % 2) c.draw(L(870, y, 1050, y, { w: 4, color: C.red }), { at: T(2, 2 + i * .2), dur: .2 }); }
    label(c, '半年后', 960, 680, T(2, 1.4), { color: C.gray });
    const sp = Math.max(0, t - T(3, .4)) * 40;
    c.draw(OBJ.gear(70, 8, { fill: C.sky }), { at: T(3, .1), dur: .6, x: 1480, y: 470, rot: sp });
    for (let i = 0; i < 9; i++) { const k = prog(t, T(3, 1.5 + i * .35), 1.6); if (k > 0 && k < 1) c.draw(OBJ.envelope(), { instant: true, x: 1480 + k * 330 * Math.cos(-1.2 + i * .3), y: 470 + k * 330 * Math.sin(-1.2 + i * .3), s: .5, op: 1 - k * .5 }); }
    c.textRow([['300 封', C.red], ['错误邮件', C.red]], 1480, 690, { at: T(3, 3.5), size: 42, anchor: 'middle' });
    // ---- 维护系统
    c.pan(1);
    c.draw(OBJ.gear(110, 11, { fill: C.sky }), { at: T(4, .1), dur: .8, x: 330, y: 470, rot: Math.max(0, t - T(4, 2)) * 20 });
    c.draw(person('hold'), { at: T(4, .5), dur: .7, x: 580, y: 860 });
    c.draw(OBJ.oilcan(), { at: T(4, 1.1), dur: .5, x: 520, y: 650, s: .7, rot: -150 });
    flakes(c, T(4, 1.8), 3, (i, k) => [445, 600 + k * 70, 5, C.yellow], 1);
    [['每周', '删掉不会做的事', 5], ['每三个月', '划掉不适用的条目', 6], ['每年', '退后一步，看全局', 7]].forEach(([a, b, ci], i) => {
      const y = 300 + i * 170;
      c.draw(OBJ.calendar({ top: [C.green, C.blue, C.red][i] }), { at: T(ci, .1), dur: .5, x: 940, y: y - 10, s: .42 });
      c.text(a, 1040, y - 10, { at: T(ci, .3), size: 46, color: [C.green, C.blue, C.red][i] });
      c.text(b, 1040, y + 50, { at: T(ci, .8), size: 40 });
    });
    c.draw(eraser(), { at: T(5, 1.6), dur: .4, x: 1660, y: 300, s: 1 });
    c.textRow([['系统', C.ink], ['也需要', C.ink], ['系统', C.green]], 1240, 870, { at: T(8, 1.6), size: 60, anchor: 'middle' });
  },
};
