# 画面编写指南（scenes.mjs）

## 基本结构

```js
import { C, OBJ, person, path, L, rect, circ, arrow, axes, curve, measure, POSES } from '#engine/lib.mjs';
import { heading, badge, card, label, spread, sparkle } from '#engine/common.mjs';
import { titleIcon, iconRow, bulletList, compare, trend, quote, speaker } from '#engine/patterns.mjs';

const myScene = {
  panels: 2,                                            // 占几块画板
  cams: e => [[e.S - .3, 0], [e.T(3, -.3), 1]],         // 第 3 句开始前 0.3 秒，镜头移到第 1 块画板
  draw(c, e) {
    const { T, E, S, Z } = e, t = c.t;                  // t = 当前时间（秒）
    c.pan(0);                                           // 之后的坐标属于第 0 块画板
    heading(c, '标题', T(0, .2));
    c.pan(1);
    ...
  },
};
export const SCENES = { my_id: myScene };              // 键名 = narration.json 的场景 id
```

一个场景定义也可以拆到多个文件，参考 `projects/assume-entropy` 的 `scenesA.mjs`、`scenesB.mjs` 和 `scenes.mjs`。

## 时间

- `T(i, off)`：第 i 句开始后 off 秒；`E(i, off)`：第 i 句结束后 off 秒。`S` / `Z` 是场景的开始和结束。
- 元素在**对应那句话开口时**出现，一般用 `T(i, .2)` 到 `T(i, 1.5)`。一句话里提到多个东西时，用 `spread(a, b, n, k)` 把出现时间均匀分开。
- 用 `out: 时间` 让元素淡出。切换小人姿势：`t < T(2) ? 'stand' : 'point'`。
- 镜头切换要等这块画板的内容全部出现、讲完之后，通常放在下一句开始前 0.3 秒。镜头走得太早，后面的内容就看不到了。如果某句话太短来不及展示，就把那句配音写长一些。

## 坐标与排版

- 每块画板 1920×1080，左上角为 (0, 0)。`c.pan(n)` 切换画板；镜头关键帧 `[时间, 画板, {x, y, z, d}]`，z 大于 1 表示放大，x、y 是镜头中心。
- **y > 940 是字幕区**，不要放内容。字幕可能折成两行，占到 y ≈ 950–1050。
- 标题默认在 y = 140（`heading`），主体内容放在 y 200–900 之间，左右各留约 100 的边距。
- 文字：`c.text(s, x, y, { at, size, anchor: 'middle', color })`，y 是**基线**；`size` 常用 36–56，标题 66–72。多色文字用 `c.textRow([[文字, 颜色], ...], x, y, o)`。
- 颜色 `C.*`：
  - 主要用 ink、red、green、blue、yellow、gray。
  - 填充用 pink、mint、sky、sand、soft、light、white、paper。
  - 另有 rust。
  - 红色表示坏、衰退，绿色表示好、维护，蓝色表示中性提示，黄色用于强调和标题下划线。

## 常用套路（engine/patterns.mjs）

| 套路 | 用途 | 调用 |
|---|---|---|
| `titleIcon` | 开场、章节页 | `titleIcon(c, { title, icon: 'gear', sub, at })` |
| `iconRow` | 几个并列概念 | `iconRow(c, [{ icon: 'house', label: '家' }, ...], { at, y })` |
| `bulletList` | 步骤、要点逐条出现 | `bulletList(c, ['一', '二'], { ats: [T(1), T(2)], x, y })` |
| `compare` | 左右对比 | `compare(c, { at, left: { title, items }, right: { title, items } })` |
| `trend` | 随时间变化的曲线 | `trend(c, { at, lines: [{ fn: u => .8 - .6 * u, at, color, label }] })` |
| `quote` | 金句收尾 | `quote(c, '一句话', { at })` |
| `speaker` | 小人和对话气泡 | `speaker(c, { at, x, poses: [[T(1), 'point']], say, sayAt })` |

`templates/project/scenes.mjs` 有全部套路的可运行示例。

## 底层接口

- `c.draw(形状, { at, dur, x, y, s, rot, color, w, out, instant, fadeIn })`：逐笔画出。形状用局部坐标，由 x、y、s、rot 摆放。
- 形状函数：
  - 基本形：`L(x1, y1, x2, y2)`、`rect(x, y, w, h, { r, fill })`、`circ(cx, cy, rx, ry, { fill })`。
  - 线条：`poly(pts)`、`closed(pts, { fill })`、`arrow(x1, y1, x2, y2, { bend })`。
  - 迷你 SVG 路径：`path('M.. L.. Q.. Z', { fill })`，返回数组，需要单个形状时取 `[0]`。
- 图标 `OBJ.*()`（局部坐标大约 ±100）：
  - 生活：house mug steam sock bed sofa plate pan faucet drop toothbrush dog
  - 交通与建筑：car boat bridge building mansion plane
  - 物品：coin envelope heart phone book pill bottle hourglass shelf magnifier piggy rope rock clay dumbbell camera ring party laptop guitar
  - 自然：sun cloud sprout weed tomato
  - 工具：toolbox wrench oilcan hammer brick gear clock scale battery calendar checklist
  - 符号与道具：tick cross flag stage mic note trophy bubble bucket
  - 慎用 tomb（墓碑意象）
- `common.mjs` 的小工具：
  - 文字与标记：heading、label、badge、card、mark（头顶符号）、paperLines
  - 动效：flakes（飘落的小点）、spread、zzz、sparkle、smoke、shakeLines
  - 小图形：bulb、shield、umbrella、toggle、milk、eraser、mud、wheel、hospital、desk
- 小人：`person(姿势)`，脚底在 (0, 0)，身高约 225。姿势有 stand happy wave point pointUp shrug sad think hips angry hold sitR slump；`walkPose(相位)` 用于走路。用 `{ ...POSES.shrug, mood: 'o' }` 改表情，mood 可选 smile grin sad o angry flat。
- 坐标图：`axes(x, y, w, h)` 返回 `{ shapes, map }`，`curve(map, fn)` 画曲线。
- 需要新图标时，用 path 和基本形自己画；能复用的图标加进 `engine/lib.mjs` 的 OBJ。

## 常见坑

- **不要用 SVG 的 `opacity` 属性或带透明度的分组**：画面外的透明图层会让 resvg 崩溃，整个渲染进程直接中止。引擎已改用 fill-opacity 和 stroke-opacity，并会自动剔除画面外的元素。
  - 用 `c.raw()` 手写 SVG 时同样要遵守。
  - 出片前跑 `./video.sh scan <项目>` 检查。
- **改了任何画面文字都要重跑 `./video.sh text <项目>`**，否则新文字会走很慢的回退路径，渲染速度暴跌。
- 只靠 `narration.json` 的句数定时：增删句子会让 `T(i)` 错位。
- `draw()` 每一帧都会调用，不要在里面做重计算或随机数。需要随机效果时，用依赖 i 的确定性公式。
- 小人和物体的 y 坐标是"脚底"或"中心"，摆放后一定要看预览确认。
