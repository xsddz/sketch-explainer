// scenesB.mjs —— 后半部分场景
import { C, OBJ, person, walkPose, path, L, rect, circ, dot, arc, poly, closed, arrow, tf, axes, curve, clamp, lerp, ease, easeOut, back, prog, measure, POSES } from '#engine/lib.mjs';
import { heading, label, badge, card, mark, flakes, spread, zzz, shakeLines, sparkle, smoke, milk, bulb, desk, paperLines, shield, umbrella, toggle, mud, wheel } from '#engine/common.mjs';
import { drawAxes, AX, sawPts } from './scenesA.mjs';

const P = (name, extra = {}) => ({ ...POSES[name], ...extra });

export const audience = {
  panels: 3,
  cams: e => [[e.S - .3, 0], [e.T(1, .2), 0, { x: 560, y: 470, z: 1.3, d: 1.2 }], [e.T(2, -.3), 1], [e.T(7, -.3), 2]],
  draw(c, e) {
    const { T, E, S } = e, t = c.t;
    c.pan(0);
    heading(c, '熵的四个战场', T(0, .2), { size: 70 });
    const boxes = [['观众', 330], ['生意', 750], ['关系', 1170], ['技能与信念', 1590]];
    boxes.forEach(([s, x], i) => {
      const at = T(0, 1 + i * .45);
      c.draw(card(x - 180, 290, 360, 420, C.white), { at, dur: .5 });
      c.text(s, x, 660, { at: at + .3, size: 44, anchor: 'middle' });
    });
    for (let i = 0; i < 5; i++) c.draw(circ(250 + i * 40, 520 - (i % 2) * 30, 18, 18, { fill: C.white }), { at: T(0, 1.3 + i * .05), dur: .2 });
    c.draw(OBJ.bucket(), { at: T(0, 1.75), dur: .5, x: 750, y: 500, s: .7 });
    c.draw(OBJ.heart(), { at: T(0, 2.2), dur: .4, x: 1170, y: 480, s: 1.8 });
    c.draw(OBJ.book(), { at: T(0, 2.65), dur: .4, x: 1530, y: 480, s: .8 });
    c.draw(OBJ.rock(), { at: T(0, 2.8), dur: .4, x: 1650, y: 520, s: .6 });
    c.draw(rect(140, 280, 380, 440, { r: 18 }), { at: T(1, .1), dur: .6, color: C.yellow, w: 9 });
    // ---- 观众
    c.pan(1);
    c.draw(OBJ.stage(), { at: T(2, -.2), dur: .6, x: 480, y: 780 });
    c.draw(person('wave'), { at: T(2, .2), dur: .6, x: 480, y: 770 });
    [['note', 330, 450, .9], ['book', 640, 430, .5]].forEach(([k, x, y, s], i) => c.draw(OBJ[k](), { at: T(2, 1 + i * .4), dur: .4, x, y, s }));
    c.draw(OBJ.laptop(), { at: T(2, 1.8), dur: .4, x: 480, y: 360, s: .55 });
    const gone = prog(t, T(4, .2), 2);
    for (let i = 0; i < 14; i++) {
      const x = 1000 + (i % 7) * 110, y = 620 + Math.floor(i / 7) * 130;
      c.draw([circ(0, -40, 26, 26, { fill: C.white }), path('M-40 20 Q-40 -10 0 -10 Q40 -10 40 20')[0]], { at: T(3, i * .08), dur: .3, x, y, op: 1 - .85 * gone });
      if (i % 3 === 0) c.draw(OBJ.heart(), { at: T(3, .8 + i * .05), dur: .2, x, y: y - 100, s: .45, out: T(4, .2) });
    }
    c.text('半年后：谁？', 1380, 480, { at: T(4, 1.2), size: 44, anchor: 'middle', color: C.gray });
    c.draw(OBJ.trophy(), { at: T(5, .1), dur: .6, x: 1700, y: 360, s: .8 });
    c.draw(path('M1650 270 L1690 300 M1650 270 L1650 310 M1650 270 L1686 280', { w: 2, color: C.gray }), { at: T(5, 1), dur: .4 });
    c.text('3 年后', 1700, 440, { at: T(5, .8), size: 34, anchor: 'middle', color: C.gray });
    c.textRow([['人们记住的，是你', C.ink], ['一直在做', C.green], ['的事', C.ink]], 960, 220, { at: T(6, .3), size: 56, anchor: 'middle' });
    // ---- 刷牙式出现
    c.pan(2);
    c.draw(OBJ.toothbrush(), { at: T(7, .6), dur: .6, x: 380, y: 300, s: 1.6, rot: Math.sin(t * 9) * 4 });
    for (let i = 0; i < 14; i++) {
      const x = 860 + (i % 7) * 120, y = 220 + Math.floor(i / 7) * 120;
      c.draw(rect(x - 45, y - 45, 90, 90, { r: 8, w: 2.5, fill: C.white }), { at: T(7, .2 + i * .04), dur: .2 });
      c.draw(OBJ.tick(x, y, 1.6), { at: spread(T(7, 1.2), E(8, -.4), 14, i), dur: .2 });
    }
    // 两种柱状图
    const base = 820;
    c.draw(L(150, base, 900, base, { w: 3 }), { at: T(9, -.6), dur: .4 });
    c.draw(L(1020, base, 1770, base, { w: 3 }), { at: T(9, -.6), dur: .4 });
    for (let i = 0; i < 12; i++) {
      c.draw(rect(170 + i * 60, base - 90, 40, 90, { fill: C.green, fop: .55, w: 2.5 }), { at: T(9, -.4 + i * .05), dur: .15 });
      if (i === 2 || i === 9) c.draw(rect(1040 + i * 60, base - 230, 40, 230, { fill: C.red, fop: .45, w: 2.5 }), { at: T(9, .3), dur: .3 });
      else c.draw(L(1040 + i * 60, base - 2, 1080 + i * 60, base - 2, { color: C.light }), { at: T(9, .3), dur: .1 });
    }
    c.text('持续的平庸', 525, 880, { at: T(9, .2), size: 42, anchor: 'middle', color: C.green });
    c.text('间歇的伟大', 1395, 880, { at: T(9, 1.2), size: 42, anchor: 'middle', color: C.red });
    c.text('>', 960, 760, { at: T(9, 2), size: 90, anchor: 'middle' });
  },
};

export const business = {
  panels: 2,
  cams: e => [[e.S - .3, 0], [e.T(8, -.3), 1]],
  draw(c, e) {
    const { T, E, S } = e, t = c.t;
    c.pan(0);
    heading(c, [['你的生意', C.ink], ['在漏水', C.blue]], T(0, .4), { size: 68 });
    const bx = 960, by = 580, s = 1.7;
    const level = .9 - .62 * prog(t, T(1), E(7) - T(1));
    // 桶内的水
    const top = by + (-100 + 190 * (1 - level)) * s, bot = by + 90 * s;
    const wAt = y => (90 - (y - (by - 100 * s)) / (190 * s) * 20) * s;
    c.draw(OBJ.bucket(), { at: T(0, -.4), dur: 1, x: bx, y: by, s });
    c.draw(closed([[bx - wAt(top) + 8, top], [bx + wAt(top) - 8, top], [bx + wAt(bot) - 14, bot - 6], [bx - wAt(bot) + 14, bot - 6]], { fill: C.sky, fop: .85, noStroke: true, noShift: true }), { at: T(0, .6), instant: t > T(0, 1.5), dur: .8 });
    c.draw(L(bx - wAt(top) + 8, top, bx + wAt(top) - 8, top, { color: C.blue, w: 3 }), { at: T(0, 1.4), instant: true });
    c.text('生意', bx, by + 40, { at: T(0, .9), size: 56, anchor: 'middle' });
    const holes = [['客户流失', 1, -1, 470], ['不再在乎你', 2, 1, 500], ['销售干涸', 3, -1, 560], ['管道清空', 4, 1, 600], ['报价过时', 5, -1, 650], ['没涨过价', 6, 1, 690], ['目标被遗忘', 7, -1, 730]];
    holes.forEach(([s0, ci, side, y]) => {
      const hx = bx + side * (wAt(y) - 4);
      c.draw(circ(hx, y, 7, 7, { fill: C.ink }), { at: T(ci, .1), dur: .2 });
      if (t > T(ci, .3) && y > top) flakes(c, T(ci, .3), 6, (i, k) => [hx + side * k * 90, y + k * k * 160, 5, C.blue], 1);
      c.draw(L(hx + side * 30, y, bx + side * 330, y, { w: 2, color: C.gray }), { at: T(ci, .3), dur: .3 });
      c.text(s0, bx + side * 350, y + 14, { at: T(ci, .5), size: 40, anchor: side < 0 ? 'end' : 'start', color: C.red });
    });
    // ---- 盛宴与饥荒
    c.pan(1);
    const ax = axes(200, 230, 1150, 520);
    c.draw(ax.shapes, { at: T(8, -.4), dur: .7 });
    c.text('收入', 180, 190, { at: T(8, -.2), size: 36, color: C.gray });
    c.draw(curve(ax.map, u => .5 + .38 * Math.sin(u * Math.PI * 4 - .5), 0, 1, 160), { at: T(8, .2), dur: 2, color: C.red, w: 6 });
    [[.165, 1], [.665, 1], [.415, 0], [.915, 0]].forEach(([u, full], i) => {
      const [x, y] = ax.map(u, full ? .95 : .05);
      c.draw(OBJ.plate(), { at: T(8, 1.2 + i * .3), dur: .3, x, y: full ? y - 30 : y + 40, s: .8 });
      if (full) c.draw([OBJ.tomato(), tf(OBJ.tomato(), 24, 4)], { at: T(8, 1.4 + i * .3), dur: .3, x: x - 10, y: y - 30 });
    });
    c.text('盛宴', ax.map(.165, 1)[0], ax.map(.165, 1)[1] - 80, { at: T(8, 1.6), size: 36, anchor: 'middle', color: C.green });
    c.text('饥荒', ax.map(.415, 0)[0], ax.map(.415, 0)[1] + 110, { at: T(8, 2.2), size: 36, anchor: 'middle', color: C.red });
    c.draw(curve(ax.map, u => .58 + .04 * Math.sin(u * Math.PI * 10) + .12 * u, 0, 1, 160), { at: T(9, .2), dur: 3, color: C.green, w: 7 });
    c.draw(card(1440, 230, 400, 560, C.mint), { at: T(9, .1), dur: .6 });
    c.text('承认熵', 1640, 300, { at: T(9, .3), size: 46, anchor: 'middle', color: C.green });
    ['问客户要什么', '复盘报价', '每年涨价', '一遍遍提醒目标'].forEach((s0, i) => {
      const at = i < 3 ? spread(T(9, .9), E(9, -.6), 3, i) : T(10, .4), y = 400 + i * 100;
      c.draw(rect(1470, y - 30, 32, 32, { w: 3, fill: C.white }), { at, dur: .2 });
      c.text(s0, 1520, y - 2, { at, size: 36 });
      c.draw(OBJ.tick(1486, y - 14, 1.1), { at: at + .5, dur: .2 });
    });
  },
};

export const relations = {
  panels: 3,
  cams: e => [[e.S - .3, 0], [e.T(5, -.3), 1], [e.T(6, -.3), 2]],
  draw(c, e) {
    const { T, E, S } = e, t = c.t;
    c.pan(0);
    heading(c, [['关系', C.ink], ['需要照料', C.green]], T(0, .2), { size: 68 });
    const apart = 130 * ease(prog(t, T(2, .4), Math.max(1, E(2) - T(2))));
    const fade = prog(t, T(2, .4), Math.max(1, E(2) - T(2)));
    const lx = 650 - apart, rx = 1270 + apart;
    c.draw(person(t < T(4) ? P('stand', { mood: fade > .7 ? 'flat' : 'smile' }) : 'shrug'), { at: T(1, -.4), dur: .7, x: lx, y: 820 });
    c.draw(person(t < T(4) ? P('stand', { mood: fade > .7 ? 'flat' : 'smile' }) : 'shrug'), { at: T(1, -.2), dur: .7, x: rx, y: 820 });
    c.draw(path(`M${lx + 45} 700 Q960 ${740 - 40 * fade} ${rx - 45} 700`), { at: T(1, .4), dur: .8, instant: t > T(1, 1.3), color: fade > .6 ? C.gray : C.green, w: 7 - 5 * fade, op: 1 - .8 * fade, dash: fade > .4 ? '14 16' : undefined });
    [['搬家', 680, 330], ['换工作', 960, 280], ['下次再约', 1240, 330]].forEach(([s0, x, y], i) => { const at = spread(T(2, .2), E(2, -1.2), 3, i); c.draw(OBJ.bubble(200, 80), { at, dur: .4, x, y, out: T(3) }); c.text(s0, x, y + 13, { at: at + .2, size: 38, anchor: 'middle', out: T(3) }); });
    c.draw(card(820, 300, 280, 220, C.white), { at: T(3, .3), dur: .6 });
    c.draw(OBJ.ring(), { at: T(3, .8), dur: .4, x: 960, y: 400, s: 1.1 });
    c.text('婚礼照片', 960, 490, { at: T(3, 1), size: 30, anchor: 'middle', color: C.gray });
    c.text('没被邀请', 960, 590, { at: T(3, 2.2), size: 40, anchor: 'middle', color: C.red });
    c.text('没人做错什么', 960, 900, { at: T(4, .5), size: 48, anchor: 'middle' });
    // ---- 买牛奶
    c.pan(1);
    c.draw(rect(700, 640, 520, 30, { fill: C.rust, fop: .5 }), { at: T(5, -.2), dur: .5 });
    c.draw([L(740, 670, 740, 840, { w: 5 }), L(1180, 670, 1180, 840, { w: 5 })], { at: T(5, 0), dur: .3 });
    c.draw(person('hold'), { at: T(5, -.1), dur: .6, x: 600, y: 860 });
    c.draw(person('hold', { mood: 'flat' }), { at: T(5, .1), dur: .6, x: 1320, y: 860 });
    for (let i = 0; i < 4; i++) c.draw(OBJ.heart(), { at: T(5, .3), dur: .3, x: 820 + i * 90, y: 520 - (i % 2) * 40, s: .6, out: T(5, 2.4), outDur: 1.2 });
    c.draw(OBJ.bubble(320, 100), { at: T(5, 3.2), dur: .4, x: 960, y: 330 });
    c.text('谁去买牛奶？', 960, 346, { at: T(5, 3.4), size: 44, anchor: 'middle' });
    c.draw(milk(), { at: T(5, 4), dur: .4, x: 960, y: 580, s: .8 });
    // ---- 主动维护
    c.pan(2);
    c.draw(OBJ.calendar({ top: C.green }), { at: T(6, .2), dur: .8, x: 520, y: 520, s: 2.2 });
    c.text('日历', 520, 330, { at: T(6, .8), size: 40, anchor: 'middle', color: C.white });
    c.draw(circ(344, 454, 34, 34, { color: C.green, w: 5 }), { at: T(7, .3), dur: .4 });
    c.draw(OBJ.phone(), { at: T(7, .6), dur: .3, x: 430, y: 600, s: .5 });
    c.text('每月1号：发消息', 520, 860, { at: T(7, 1.2), size: 40, anchor: 'middle', color: C.green });
    c.draw(OBJ.heart(), { at: T(8, .3), dur: .4, x: 696, y: 620, s: .9 });
    c.text('周五：约会之夜', 520, 920, { at: T(8, .7), size: 40, anchor: 'middle', color: C.red });
    c.text('不浪漫？', 1400, 260, { at: T(9, .3), size: 48, anchor: 'middle', color: C.gray });
    c.text('五十岁，朋友更少', 1400, 340, { at: T(9, 2.6), size: 42, anchor: 'middle', color: C.gray });
    c.draw(person('happy'), { at: T(10, .1), dur: .6, x: 1220, y: 860 });
    c.draw(person('happy'), { at: T(10, .3), dur: .6, x: 1580, y: 860 });
    const beat = 1 + .08 * Math.sin(t * 5);
    c.draw(OBJ.heart(), { at: T(10, 1), dur: .4, x: 1400, y: 640, s: 1.4 * beat });
    c.draw([arrow(1260, 480, 1540, 480, { bend: -50 }), arrow(1540, 520, 1260, 520, { bend: -50 })], { at: T(11, .3), dur: .7, color: C.green, w: 5 });
    c.text('一次又一次地选择', 1400, 430, { at: T(11, 1), size: 40, anchor: 'middle', color: C.green });
  },
};

export const skills = {
  panels: 2,
  cams: e => [[e.S - .3, 0], [e.T(6, -.3), 1]],
  draw(c, e) {
    const { T, E, S } = e, t = c.t;
    c.pan(0);
    heading(c, [['技能会', C.ink], ['褪色', C.gray], ['，信念会', C.ink], ['变硬', C.rust]], T(0, .2), { size: 62 });
    const h = 380 - 270 * ease(prog(t, T(1, .3), E(3) - T(1)));
    c.draw(rect(210, 820 - h, 90, h, { fill: C.green, fop: .5 }), { at: T(1, .1), dur: .5, instant: t > T(1, .7) });
    c.draw(L(170, 820, 340, 820), { at: T(1, 0), dur: .3 });
    c.text('技能', 255, 870, { at: T(1, .2), size: 40, anchor: 'middle' });
    c.draw(OBJ.laptop(), { at: T(2, .1), dur: .6, x: 620, y: 420, s: 1.2 });
    c.text('{ ; } ?', 620, 370, { at: T(2, 1.2), size: 40, anchor: 'middle', color: C.red });
    c.text('5 年后', 620, 490, { at: T(2, .9), size: 32, anchor: 'middle', color: C.gray });
    c.draw(OBJ.mic(), { at: T(3, .1), dur: .4, x: 540, y: 840 });
    c.draw(person('hold', { mood: 'o' }), { at: T(3, .2), dur: .5, x: 660, y: 860, s: .75 });
    c.draw(shakeLines(560, 760, 30), { at: T(3, 1), dur: .3, x: Math.sin(t * 50) * 3 });
    // 右侧：两种练法
    c.text('每天 20 分钟', 1060, 290, { at: T(5, .1), size: 40, color: C.green });
    c.draw(L(1060, 460, 1800, 460, { w: 3 }), { at: T(5, .1), dur: .4 });
    c.draw(poly(Array.from({ length: 31 }, (_, i) => [1060 + i * 24.6, 360 + (i % 2) * 8])), { at: T(5, .4), dur: 1.4, color: C.green, w: 6 });
    c.text('每月一次 3 小时', 1060, 590, { at: T(5, 1.8), size: 40, color: C.red });
    c.draw(L(1060, 780, 1800, 780, { w: 3 }), { at: T(5, 1.8), dur: .4 });
    const sp = []; for (let m = 0; m < 3; m++) { const x0 = 1060 + m * 246; sp.push([x0, 760], [x0 + 10, 650]); for (let k = 1; k <= 8; k++) sp.push([x0 + 10 + k * 29, 650 + 110 * (1 - Math.exp(-k / 3))]); }
    c.draw(poly(sp), { at: T(5, 2.2), dur: 1.6, color: C.red, w: 6 });
    // ---- 信念
    c.pan(1);
    const hard = prog(t, T(6, 1.2), 1.4);
    c.draw(OBJ.clay(), { at: T(6, .1), dur: .6, x: 420, y: 470, s: 1.6, op: 1 - hard });
    c.draw(OBJ.rock(), { at: T(6, 1.2), instant: true, x: 420, y: 470, s: 1.6, op: hard });
    c.text(hard < .5 ? '软的' : '硬的', 420, 620, { at: T(6, .5), size: 40, anchor: 'middle', color: hard < .5 ? C.rust : C.gray, instant: true });
    c.text('信念', 420, 320, { at: T(6, .3), size: 48, anchor: 'middle' });
    c.draw(person(t < T(7, 2) ? 'think' : 'hold'), { at: T(7, -.1), dur: .6, x: 760, y: 860 });
    c.draw(OBJ.magnifier(), { at: T(7, .4), dur: .4, x: 620, y: 640, s: .6, out: T(7, 2) });
    c.draw(shield(), { at: T(7, 2.1), dur: .4, x: 640, y: 700, s: 1.1 });
    for (let i = 0; i < 3; i++) { const k = prog(t, T(8, .5 + i * .8), 1.2); if (k > 0 && k < 1) { const x = k < .6 ? 1100 - k / .6 * 450 : 650 + (k - .6) / .4 * 200, y = 470 + i * 50 - (k > .6 ? (k - .6) * 300 : 0); c.draw(arrow(x + 80, y, x, y), { instant: true, color: C.blue, w: 5 }); } }
    c.text('新证据', 1120, 400, { at: T(8, .5), size: 38, color: C.blue });
    c.draw(OBJ.book({ fill: C.pink }), { at: T(9, .1), dur: .5, x: 1300, y: 330, s: .8 });
    c.text('不同意见', 1460, 340, { at: T(9, .5), size: 40 });
    c.draw(OBJ.flag(), { at: T(10, .1), dur: .5, x: 1180, y: 640, s: .6 });
    c.draw(path('M1200 640 Q1350 600 1500 650 Q1620 690 1700 640', { dash: '12 12' }), { at: T(10, .6), dur: 1.2, color: C.gray, w: 4 });
    c.text('从零推理', 1220, 700, { at: T(10, .4), size: 34, color: C.gray });
    c.draw(OBJ.tick(1730, 630, 2), { at: T(11, .3), dur: .3 });
    c.draw(OBJ.cross(1730, 730, 1.3), { at: T(11, 1.6), dur: .3 });
    c.text('偶尔', 1790, 742, { at: T(11, 1.8), size: 30, color: C.red });
    c.draw(person('point', { mood: 'grin' }), { at: T(12, .3), dur: .5, x: 1500, y: 880, s: .55 });
    c.draw(OBJ.bubble(180, 70), { at: T(12, .9), dur: .3, x: 1640, y: 750 });
    c.text('其实…', 1640, 762, { at: T(12, 1.1), size: 34, anchor: 'middle' });
  },
};

export const verdict = {
  panels: 2,
  cams: e => [[e.S - .3, 0], [e.T(6, -.3), 1]],
  draw(c, e) {
    const { T, E, S } = e, t = c.t;
    c.pan(0);
    const judgeOut = T(4, 1);
    c.draw(rect(1150, 560, 320, 260, { fill: C.rust, fop: .5 }), { at: T(0, -.4), dur: .7, out: judgeOut });
    c.draw(circ(1310, 470, 70, 70, { fill: C.pink, color: C.red }), { at: T(0, .1), dur: .5, out: judgeOut });
    c.text('熵', 1310, 500, { at: T(0, .5), size: 80, anchor: 'middle', color: C.red, out: judgeOut });
    c.draw([rect(1420, 520, 70, 30, { fill: C.rust }), L(1455, 550, 1455, 610, { w: 6 })], { at: T(0, .7), dur: .4, out: judgeOut, rot: 0 });
    c.draw(rect(380, 640, 260, 180, { fill: C.soft }), { at: T(0, .2), dur: .5, out: T(4, 1) });
    c.draw(person(t < T(4, 1) ? 'sad' : 'happy'), { at: T(0, .5), dur: .6, x: 510, y: 820 });
    c.text('审判？', 960, 170, { at: T(0, 1.2), size: 56, anchor: 'middle', out: T(4, 1) });
    // 证据卡
    const ev = [[1, 380, '一直住在里面'], [2, 960, '没去健身房'], [3, 1540, '都在“打算联系”']];
    ev.forEach(([ci, x, s0]) => { c.draw(card(x - 160, 230, 320, 220, C.white), { at: T(ci, -.1), dur: .4, out: T(4, 1) }); c.text('因为' + s0, x, 420, { at: T(ci, .6), size: 30, anchor: 'middle', color: C.green, out: T(4, 1) }); });
    c.draw(OBJ.house(), { at: T(1, .2), dur: .4, x: 330, y: 380, s: .45, out: T(4, 1) });
    c.draw(OBJ.sock({ fill: C.pink }), { at: T(1, .5), dur: .3, x: 460, y: 340, s: .5, rot: 30, out: T(4, 1) });
    c.draw(OBJ.sofa(), { at: T(2, .2), dur: .4, x: 960, y: 370, s: .55, out: T(4, 1) });
    c.draw(person('stand', { mood: 'flat' }), { at: T(3, .2), dur: .3, x: 1470, y: 380, s: .45, out: T(4, 1) });
    c.draw(person('stand', { mood: 'flat' }), { at: T(3, .3), dur: .3, x: 1610, y: 380, s: .45, out: T(4, 1) });
    c.draw(OBJ.cloud({ color: C.blue, fill: C.sky }), { at: T(4, 1.2), dur: .6, x: 1310, y: 420, s: 1.3 });
    flakes(c, T(4, 1.8), 10, (i, k) => [1230 + (i * 37) % 170, 470 + k * 200, 5, C.blue], 1.2);
    c.draw(OBJ.plate(), { at: T(4, 2.4), dur: .3, x: 600, y: 690, s: .7 });
    c.textRow([['碗总得有人洗，', C.ink], ['但你不是失败者', C.green]], 960, 230, { at: T(5, .3), size: 54, anchor: 'middle' });
    // ---- 没有终点
    c.pan(1);
    [['有条理', 300], ['身材好', 300 + 200], ['生意顺利', 300 + 400]].forEach(([s0, y], i) => {
      c.draw(toggle(true), { at: T(6, .3 + i * .7), dur: .4, x: 360, y: y + 60, s: 1.1 });
      c.text(s0, 450, y + 74, { at: T(6, .5 + i * .7), size: 42 });
      c.draw(OBJ.cross(360, y + 60, 2.6), { at: T(6, 3 + i * .3), dur: .3 });
    });
    c.draw(path('M960 520 C960 400 1180 400 1240 520 C1300 640 1520 640 1520 520 C1520 400 1300 400 1240 520 C1180 640 960 640 960 520 Z'), { at: T(7, .1), dur: 1.4, color: C.green, w: 9 });
    c.text('没有终点', 1240, 350, { at: T(7, .6), size: 56, anchor: 'middle', color: C.green });
    c.text('= 没有会失败的终点', 1240, 730, { at: T(8, .5), size: 46, anchor: 'middle' });
    c.draw(rect(1050, 800, 50, 50, { w: 4, fill: C.white }), { at: T(9, .3), dur: .3 });
    c.text('这周，做了吗？', 1120, 842, { at: T(9, .6), size: 46 });
    c.draw(OBJ.tick(1075, 818, 2.2), { at: E(9, -.2), dur: .3 });
  },
};

export const rot = {
  panels: 3,
  cams: e => [[e.S - .3, 0], [e.T(1, .1), 0, { x: 700, y: 430, z: 1.2, d: 1.1 }], [e.T(2, -.3), 1], [e.T(6, -.3), 2]],
  draw(c, e) {
    const { T, E, S } = e, t = c.t;
    c.pan(0);
    c.draw(OBJ.toolbox(), { at: T(0, .2), dur: .9, x: 960, y: 700, s: 1.6 });
    c.text('对抗熵的工具箱', 960, 720, { at: T(0, 1), size: 40, anchor: 'middle', color: C.white });
    const tools = ['主动放下', '最小剂量', '失败预演', '留余量', '可见', '预算'];
    tools.forEach((s0, i) => {
      const a = Math.PI * (1.12 + i * .152), x = 960 + Math.cos(a) * 560, y = 640 + Math.sin(a) * 420;
      const at = T(0, 1.6 + i * .3);
      badge(c, i + 1, x - 40 - measure(s0, 40) / 2, y - 12, at);
      c.text(s0, x, y + 2, { at: at + .2, size: 40, anchor: 'middle', color: i === 0 && t > T(1) ? C.red : C.ink });
    });
    // ---- 一起出问题
    c.pan(1);
    const items = [['dumbbell', '健康', .8], ['bed', '睡眠', .55], ['piggy', '财务', .55], ['heart', '亲密关系', 1.2], ['building', '销售管道', .4], ['shelf', '书架', .55]];
    items.forEach(([k, s0, sc], i) => {
      const x = 230 + i * 292, bad = [1, 3, 4].includes(i), ok = i === 5;
      const shake = bad && t > T(5, .3) ? Math.sin(t * 30) * 4 : 0;
      c.draw(OBJ[k](), { at: T(2, -.3 + i * .15), dur: .5, x: x + shake, y: k === 'building' ? 640 : k === 'shelf' ? 640 : 540, s: sc });
      c.text(s0, x, 720, { at: T(2, i * .15), size: 38, anchor: 'middle' });
      for (let j = 0; j < 3; j++) c.draw(circ(x - 40 + j * 35, 470 + (j % 2) * 50, 9, 8, { fill: C.rust, color: C.rust, w: 2 }), { at: T(2, 2.4), dur: .2, out: ok ? T(4, .2) : undefined });
      if (ok) c.draw(OBJ.tick(x, 800, 2.4), { at: T(4, .5), dur: .3 });
      if (bad) c.draw(OBJ.cross(x, 800, 2), { at: T(5, .4 + [1, 3, 4].indexOf(i) * .6), dur: .3 });
    });
    c.text('一起出问题', 960, 870, { at: T(2, 3), size: 46, anchor: 'middle', color: C.red, out: T(3) });
    c.draw(OBJ.hourglass(), { at: T(3, .1), dur: .6, x: 960, y: 250, s: .9, rot: t > T(3, .8) ? Math.min(180, (t - T(3, .8)) * 200) : 0 });
    c.text('90 天不管', 1110, 265, { at: T(3, .6), size: 46, color: C.blue });
    // ---- 两个问题与两张清单
    c.pan(2);
    c.draw(card(140, 150, 720, 740, C.white), { at: T(6, .1), dur: .6 });
    c.text('需要我关注的事', 500, 230, { at: T(6, .5), size: 46, anchor: 'middle' });
    [['真的重要吗？', 7, 0], ['崩了会难过吗？', 7, 2]].forEach(([s0, ci, d], i) => { const y = 360 + i * 110; c.draw(rect(200, y - 36, 40, 40, { w: 3 }), { at: T(ci, d), dur: .2 }); c.text(s0, 265, y - 2, { at: T(ci, d + .2), size: 46 }); });
    c.textRow([['任何一个“否”', C.red], ['→', C.ink], ['放弃它', C.red]], 500, 640, { at: T(8, .4), size: 44, anchor: 'middle' });
    [['laptop', '副业', 1100, .55], ['envelope', '订阅', 1360, .8], ['guitar', '吉他', 1640, .6]].forEach(([k, s0, x, sc], i) => {
      const at = spread(T(9, .1), E(9, -1.2), 3, i);
      c.draw(OBJ[k](), { at, dur: .5, x, y: k === 'guitar' ? 370 : 300, s: sc });
      c.text(s0, x, 440, { at: at + .3, size: 36, anchor: 'middle' });
      if (k !== 'guitar') c.draw(OBJ.cross(x, 290, 2.2), { at: at + .7, dur: .3 });
      else { c.draw(rect(x + 30, 220, 110, 50, { fill: C.yellow, r: 6 }), { at: at + .7, dur: .3 }); c.text('卖掉', x + 85, 256, { at: at + .9, size: 30, anchor: 'middle' }); }
    });
    c.draw(card(1000, 520, 330, 260, C.mint), { at: T(11, .1), dur: .5 });
    c.text('要维护', 1165, 580, { at: T(11, .3), size: 40, anchor: 'middle', color: C.green });
    for (let i = 0; i < 3; i++) c.draw(L(1040, 640 + i * 44, 1290 - (i % 2) * 50, 640 + i * 44, { w: 3, color: C.green }), { at: T(11, .6 + i * .2), dur: .2 });
    c.draw(card(1400, 520, 380, 400, C.soft), { at: T(11, 1.6), dur: .5 });
    c.text('有意放弃', 1590, 580, { at: T(11, 1.8), size: 40, anchor: 'middle', color: C.gray });
    for (let i = 0; i < 7; i++) c.draw(L(1440, 640 + i * 40, 1740 - (i % 3) * 40, 640 + i * 40, { w: 3, color: C.gray }), { at: T(11, 2.1 + i * .15), dur: .15 });
  },
};

export const dose = {
  panels: 2,
  cams: e => [[e.S - .3, 0], [e.T(6, -.3), 1]],
  draw(c, e) {
    const { T, E, S } = e, t = c.t;
    c.pan(0);
    heading(c, [['②', C.ink], ['最小有效剂量', C.green]], T(0, .2), { size: 66 });
    c.draw(OBJ.bottle(), { at: T(0, .4), dur: .8, x: 330, y: 520, s: 1.4 });
    c.text('剂量', 330, 580, { at: T(0, 1.2), size: 38, anchor: 'middle' });
    const rows = [['每周 2 次力量训练', '保住肌肉'], ['每月联系 1 次', '维持友谊'], ['每天练 20 分钟', '保住技能'], ['每月看 1 小时财务', '早发现问题']];
    rows.forEach(([a, b], i) => {
      const y = 320 + i * 130, ci = 1 + i;
      const k = easeOut(prog(t, T(ci, -.1), .6));
      c.draw(OBJ.pill({ fill: [C.green, C.blue, C.yellow, C.red][i] }), { at: T(ci, -.1), instant: true, x: 440 + 280 * k, y: y - 14, s: .7, rot: (1 - k) * 360 });
      c.text(a, 800, y, { at: T(ci, .3), size: 44 });
      c.text('→ ' + b, 1230 + 140, y, { at: T(ci, 1.3), size: 44, color: C.green });
    });
    c.text('比你以为的少', 1100, 880, { at: T(5, .4), size: 52, anchor: 'middle', color: C.green });
    // ---- 失败预演
    c.pan(1);
    heading(c, [['③', C.ink], ['失败预演', C.ink]], T(6, .2), { size: 66 });
    // 一年后的项目文件夹，盖上“失败”印章
    c.draw([path('M-120 -70 L-120 -95 L-45 -95 L-28 -70', { fill: C.sand })[0], rect(-120, -70, 240, 170, { fill: C.sand })], { at: T(6, .6), dur: .8, x: 430, y: 560, s: 1.4 });
    c.text('新项目', 430, 520, { at: T(6, 1.2), size: 42, anchor: 'middle' });
    c.text('一年后', 430, 400, { at: T(7, .3), size: 38, anchor: 'middle', color: C.gray });
    c.draw(rect(-95, -38, 190, 76, { r: 8, w: 5, color: C.red }), { at: T(7, .8), dur: .35, x: 430, y: 615, rot: -6 });
    c.text('失败了', 430, 632, { at: T(7, 1), size: 46, anchor: 'middle', color: C.red });
    c.draw(card(900, 240, 860, 560, C.white), { at: T(7, .6), dur: .6 });
    c.text('失败的原因：', 950, 320, { at: T(7, 1.2), size: 44 });
    ['腻了', '忘了推广', '客服工作太多'].forEach((s0, i) => {
      const at = spread(T(8, 1.6), E(8, -.8), 3, i), y = 420 + i * 100;
      c.text(`${i + 1}. ${s0}`, 960, y, { at, size: 44 });
      c.draw(OBJ.gear(22, 7, { fill: C.pink }), { at: at + .4, dur: .3, x: 1560, y: y - 14 });
      c.text('维护', 1600, y, { at: at + .5, size: 32, color: C.red });
    });
    c.text('愿意承担吗？', 1330, 900, { at: T(9, .5), size: 50, anchor: 'middle' });
    c.draw(rect(1060, 840, 70, 70, { r: 10, w: 4 }), { at: T(9, 1.4), dur: .3 });
    c.draw(rect(1530, 840, 70, 70, { r: 10, w: 4 }), { at: T(9, 1.6), dur: .3 });
  },
};

export const slack = {
  panels: 4,
  cams: e => [[e.S - .3, 0], [e.T(4, -.3), 1], [e.T(7, -.3), 2], [e.T(12, -.3), 3]],
  draw(c, e) {
    const { T, E, S } = e, t = c.t;
    c.pan(0);
    heading(c, [['④', C.ink], ['处处留余量', C.ink]], T(0, .2), { size: 66 });
    c.draw(OBJ.calendar(), { at: T(1, .1), dur: .6, x: 380, y: 480, s: 1.5 });
    for (let r = 0; r < 4; r++) for (let k = 0; k < 5; k++) c.draw(rect(380 - 125 + k * 60, 480 - 50 + r * 57, 40, 36, { fill: C.red, fop: .5, noStroke: true }), { at: T(1, .5 + (r * 5 + k) * .04), dur: .1 });
    c.text('日程全满', 380, 720, { at: T(1, 1), size: 40, anchor: 'middle', color: C.red });
    c.draw(OBJ.piggy(), { at: T(1, 2.2), dur: .6, x: 960, y: 420, s: .8 });
    c.text('¥0', 960, 330, { at: T(1, 2.8), size: 44, anchor: 'middle', color: C.red });
    c.draw(OBJ.car(), { at: T(1, 3.4), dur: .6, x: 960, y: 700, s: .8 });
    c.draw(smoke(1050, 590), { at: T(1, 4), dur: .4 });
    const snap = t > T(2, 2);
    if (!snap) c.draw(OBJ.rope(0), { at: T(2, .1), dur: .5, x: 1560, y: 360, rot: Math.sin(t * 40) * .5 });
    else { c.draw(path('M1360 360 Q1380 420 1400 470', { w: 6, color: C.rust }), { instant: true }); c.draw(path('M1760 360 Q1740 420 1720 470', { w: 6, color: C.rust }), { instant: true }); c.text('啪！', 1560, 330, { at: T(2, 2), size: 50, anchor: 'middle', color: C.red }); }
    c.text('太紧', 1560, 300, { at: T(2, .4), size: 36, anchor: 'middle', out: T(2, 2) });
    c.draw(OBJ.rope(90 + Math.sin(t * 2) * 15), { at: T(2, 2.6), dur: .6, x: 1560, y: 620, instant: t > T(2, 3.3) });
    c.text('有余量', 1560, 780, { at: T(2, 3), size: 36, anchor: 'middle', color: C.green });
    c.textRow([['顺利时像浪费，', C.gray], ['出事时是明智', C.green]], 960, 890, { at: T(3, .3), size: 50, anchor: 'middle' });
    // ---- 可见
    c.pan(1);
    heading(c, [['⑤', C.ink], ['让维护可见', C.ink]], T(4, .2), { size: 66 });
    c.draw(OBJ.cloud({ fill: C.soft, color: C.light }), { at: T(5, .1), dur: .7, x: 520, y: 520, s: 3 });
    ['保险', '涨价', '体检'].forEach((s0, i) => c.text(s0, 420 + i * 100, 540 + (i % 2) * 40, { at: T(5, .6 + i * .2), size: 36, anchor: 'middle', color: C.light, out: T(6, 1) }));
    c.text('看不见 = 不维护', 520, 790, { at: T(5, .8), size: 42, anchor: 'middle', color: C.gray });
    c.draw(arrow(900, 520, 1100, 520), { at: T(6, .3), dur: .5, color: C.green, w: 6 });
    c.draw(OBJ.calendar({ top: C.green }), { at: T(6, .6), dur: .7, x: 1400, y: 520, s: 1.7 });
    [['续保险', 1260, 500], ['涨价', 1400, 560], ['体检', 1540, 620]].forEach(([s0, x, y], i) => { c.draw(rect(x - 60, y - 32, 120, 44, { fill: C.yellow, r: 8 }), { at: T(6, 1.6 + i * .7), dur: .3 }); c.text(s0, x, y, { at: T(6, 1.8 + i * .7), size: 30, anchor: 'middle' }); });
    // ---- 预算
    c.pan(2);
    heading(c, [['⑥', C.ink], ['为维护做预算', C.ink]], T(7, .2), { size: 66 });
    c.draw(OBJ.piggy(), { at: T(7, .6), dur: .8, x: 320, y: 560, s: 1.3 });
    c.text('时间', 320, 575, { at: T(7, 1.4), size: 40, anchor: 'middle' });
    const slots = [['magnifier', '每季度审计', 8, .9], ['phone', '跟进', 9, 1], ['person', '重新开始', 10, .55], ['hammer', '重建', 11, .7]];
    slots.forEach(([k, s0, ci, sc], i) => {
      const x = 780 + i * 300;
      c.draw(card(x - 130, 330, 260, 380, C.white), { at: T(ci, -.1), dur: .4 });
      const shape = k === 'person' ? person(t < T(10, 1.6) ? 'slump' : 'happy') : OBJ[k]();
      c.draw(shape, { at: T(ci, .2), dur: .5, x, y: k === 'person' ? 640 : 500, s: sc, rot: k === 'hammer' ? -30 : 0 });
      c.text(s0, x, 670, { at: T(ci, .5), size: 36, anchor: 'middle' });
      if (k === 'hammer') for (let j = 0; j < 3; j++) c.draw(OBJ.brick(), { at: T(ci, 1 + j * .3), dur: .2, x: x - 50 + (j % 2) * 90, y: 640 - 60 - Math.floor(j / 2) * 40, s: .9 });
    });
    c.draw(arrow(470, 520, 640, 520), { at: T(8, .3), dur: .4, color: C.green, w: 5 });
    // ---- 每天 20 分钟
    c.pan(3);
    c.draw(OBJ.clock(), { at: T(12, .2), dur: .6, x: 420, y: 420, s: 1.8 });
    c.draw(arc(420, 420, 85, -90, -90 + 120 * prog(t, T(12, 1), 2), { color: C.green, w: 14 }), { at: T(12, 1), instant: true, op: .6 });
    c.text('每天 20 分钟', 420, 650, { at: T(12, 1.4), size: 48, anchor: 'middle', color: C.green });
    c.draw(desk(), { at: T(12, 2), dur: .4, x: 420, y: 820 });
    c.draw(person('hold'), { at: T(12, 2.2), dur: .5, x: 300, y: 900, s: .6 });
    c.draw(OBJ.phone(), { at: T(13, .1), dur: .5, x: 1050, y: 420, s: 1.4 });
    c.draw(OBJ.heart({ fill: C.light, color: C.gray }), { at: T(13, .5), dur: .3, x: 1050, y: 400, s: .7 });
    c.text('0', 1050, 480, { at: T(13, .8), size: 40, anchor: 'middle', color: C.gray });
    c.text('不性感', 1050, 600, { at: T(13, 1.4), size: 40, anchor: 'middle', color: C.gray });
    c.draw(mud(), { at: T(14, .1), dur: .5, x: 1550, y: 780 });
    c.draw(wheel(t * 9), { at: T(14, .3), dur: .6, x: 1550, y: 710 });
    flakes(c, T(14, .8), 8, (i, k) => [1550 + (i % 2 ? 1 : -1) * (60 + k * 120), 760 - Math.sin(k * Math.PI) * 120, 6, '#8a6b47'], 1);
    c.text('没有它：原地空转', 1550, 520, { at: T(14, 1), size: 44, anchor: 'middle', color: C.red });
  },
};

export const finale = {
  panels: 3,
  cams: e => [[e.S - .3, 0], [e.T(5, -.3), 1], [e.T(9, -.6), 2, { d: 1.6 }]],
  draw(c, e) {
    const { T, E, S } = e, t = c.t;
    c.pan(0);
    const map = drawAxes(c, T(0, -.4));
    c.draw(curve(map, u => .85 - .7 * u, 0, 1, 80), { at: T(1, .3), dur: 2.4, color: C.red, w: 7 });
    c.text('只有开端', map(1, .15)[0] + 20, map(1, .15)[1] + 12, { at: T(1, 2.2), size: 38, color: C.red });
    const zig = []; for (let i = 0; i <= 8; i++) { zig.push(map(i / 8, .55 + .3 * (i % 2 ? -1 : 1) * (.6 + .4 * Math.sin(i)))); }
    c.draw(poly(zig), { at: T(2, .3), dur: 2.4, color: C.red, w: 5, op: .75 });
    c.text('偶尔突击', map(1, .7)[0] + 20, map(1, .7)[1] + 40, { at: T(2, 2.2), size: 38, color: C.red });
    c.draw(poly(sawPts(map, 0, 1, 14, .62, .57, .25)), { at: T(3, .3), dur: 3, color: C.green, w: 8 });
    c.text('持续维护', map(1, .87)[0] + 20, map(1, .87)[1] + 12, { at: T(3, 3), size: 42, color: C.green });
    c.textRow([['区别：', C.ink], ['接受熵，并做好准备', C.green]], 960, 150, { at: T(4, 1.6), size: 54, anchor: 'middle' });
    // ---- 三条法则
    c.pan(1);
    heading(c, '三条经验法则', T(5, .2), { size: 70 });
    const rules = [['假设一切都会衰退', '开始之前，先算维护成本', 'hourglass', .7], ['少拥有，主动决定放下什么', '不拥有，就不用维护', 'toolbox', .55], ['靠系统和最小剂量，而不是动力', '系统也需要维护', 'gear', .55]];
    rules.forEach(([a, b, k, sc], i) => {
      const y = 330 + i * 200, ci = 6 + i;
      c.draw(card(160, y - 80, 1600, 170, [C.sand, C.mint, C.sky][i]), { at: T(ci, -.2), dur: .6 });
      badge(c, i + 1, 240, y, T(ci, .1));
      c.text(a, 310, y - 4, { at: T(ci, .3), size: 52 });
      c.text(b, 310, y + 56, { at: T(ci, 2), size: 36, color: C.gray });
      c.draw(k === 'gear' ? OBJ.gear(60, 8, { fill: C.white }) : OBJ[k](), { at: T(ci, 1), dur: .6, x: 1640, y: y + 5, s: sc });
    });
    // ---- 尾声：菜园
    c.pan(2);
    c.draw(OBJ.sun(), { at: T(9, -1), dur: .8, x: 1520, y: 330, s: 1.3 });
    c.draw(path('M200 780 Q960 768 1720 782'), { at: T(9, -.8), dur: .8, color: C.rust, w: 5 });
    for (let i = 0; i < 6; i++) { c.draw(OBJ.sprout(110), { at: T(9, -.5 + i * .12), dur: .4, x: 900 + i * 140, y: 778 }); if (i % 2 === 0) c.draw(OBJ.tomato(), { at: T(9, .2 + i * .1), dur: .3, x: 920 + i * 140, y: 700 }); }
    c.draw(person('hold'), { at: T(9, -.2), dur: .7, x: 620, y: 870 });
    c.draw(OBJ.weed(70), { at: T(9, 0), dur: .3, x: 700, y: 720 - Math.max(0, Math.sin((t - T(9)) * 2)) * 30, s: 1 });
    c.text('熵一定会发生。', 960, 200, { at: T(9, .2), size: 70, anchor: 'middle' });
    c.text('你怎么应对它，才算数。', 960, 310, { at: T(10, .2), size: 70, anchor: 'middle', color: C.green, dur: 1.4 });
  },
};
