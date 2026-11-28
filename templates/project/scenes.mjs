// scenes.mjs —— 画面定义（示例：演示 engine/patterns.mjs 里的常用套路）
//
// 每个场景 = { panels, cams, draw }，键名必须和 narration.json 里的场景 id 一致：
//   panels  这个场景占几块画板（每块 1920×1080，沿 x 轴排开，用 c.pan(n) 切到第 n 块）
//   cams    镜头关键帧 e => [[时间, 画板号, {x, y, z, d}?], ...]（z 缩放，d 移动用时；不写就居中看整块画板）
//   draw    (c, e) => { ... } 每一帧都会调用，按时间决定画什么
//
// 时间工具 e：T(i, 偏移) = 第 i 句开始时间；E(i, 偏移) = 第 i 句结束时间；S / Z = 场景开始 / 结束
// 画图接口 c：c.draw(形状, {at, dur, x, y, s, rot, color, w, out})；c.text(文字, x, y, {at, size, anchor, color, out})
// 画面底部 y > 940 是字幕区，不要放内容。
import { C, OBJ } from '#engine/lib.mjs';
import { heading } from '#engine/common.mjs';
import { titleIcon, iconRow, bulletList, compare, trend, quote, speaker } from '#engine/patterns.mjs';

const intro = {
  panels: 1,
  draw(c, e) {
    const { T } = e;
    titleIcon(c, { title: '示例项目', icon: 'gear', at: T(0, .2), s: 1.4, y: 520 });
    speaker(c, { at: T(0, .5), x: 300, poses: [[T(1), 'point'], [T(2), 'happy']], say: '照着改就行', sayAt: T(2, .3) });
  },
};

const list = {
  panels: 2,
  cams: e => [[e.S - .3, 0], [e.T(1, -.3), 1]],
  draw(c, e) {
    const { T } = e;
    c.pan(0);
    heading(c, '逐条清单', T(0, .1));
    bulletList(c, ['写配音稿', '设计画面', '一键出片'], { ats: [T(0, .8), T(0, 1.6), T(0, 2.4)], x: 640, y: 380, gap: 140 });
    c.pan(1);
    heading(c, '并列图标', T(1, .1));
    iconRow(c, [{ icon: 'house', label: '家' }, { icon: 'clock', label: '时间' }, { icon: 'trophy', label: '目标' }, { icon: 'calendar', label: '计划' }], { at: T(1, .6), y: 500 });
    c.text('步骤 → 清单，并列 → 图标', 960, 860, { at: T(2, .3), size: 46, anchor: 'middle', color: C.blue });
  },
};

const compareScene = {
  panels: 3,
  cams: e => [[e.S - .3, 0], [e.T(1, -.3), 1], [e.T(2, -.3), 2]],
  draw(c, e) {
    const { T } = e;
    c.pan(0);
    compare(c, { at: T(0, .3), left: { title: '只靠冲刺', items: ['偶尔用力', '很快回落'] }, right: { title: '持续投入', items: ['每天一点', '稳步上升'] } });
    c.pan(1);
    trend(c, { at: T(1, .1), lines: [
      { fn: u => .8 - u * .6, at: T(1, .8), color: C.red, label: '不管它' },
      { fn: u => .3 + u * .5, at: T(1, 1.6), color: C.green, label: '持续维护' },
    ] });
    c.pan(2);
    quote(c, '小步持续，胜过偶尔用力', { at: T(2, .3) });
  },
};

export const SCENES = { intro, list, compare: compareScene };
