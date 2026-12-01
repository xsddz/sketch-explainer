# 画面编写指南（scenes.mjs）

## 一、核心原则：把白纸当短片舞台，而不是 PPT

不要用固定模板套所有文章。写画面前先问自己：**这一段如果拍成简笔短片，最生动、最好懂的物理画面是什么？**

- **摆脱幻灯片惯性**：减少千篇一律的圆角矩形卡片框、居中竖虚线两栏分屏与机械套用的顶栏大标题；优先用开放白纸构图、无边框柔色水彩晕染、有动作的人物与具体物理隐喻（杠杆、天平、钟摆、冰山、流水线、波浪、桥、铁盒、飞轮、盾牌等）来表达关系。
- **按题材自由选择空间与转场组织**（可在一个长视频里自然混搭，不必锁死同一种方式）：
  1. **单舞台活体演化**：同一概念跨阶段变化（如历史翻转、状态对比、趋势演进），优先在**同一个画面舞台**上让视觉主体连续动作，而不是画两张雷同的图来回切；进入新阶段时让旧阶段元素同步 `out` 清场，避免不同时代的元素尴尬同框。
  2. **连续横移 / 纵深探索（1D 或 2D 自由世界）**：适合递进过程、流水线、时间轴、水上水下分层、起伏地景等，用跟踪摇镜、垂直下潜、超微距特写再大幅拉远来放大视觉冲击力。
  3. **章节柔光溶切（`trans: 'fade'`）**：不同主题大章之间，干净地像翻书一样用米白纸面柔光过渡，给观众思维留白，不必为了强行连通而把画面塞进死板网格。
  4. **留驻大白板（`persist: true`）**：当整篇文章画区不多、且天然适合最后拼成一张地图时再选用；不必强行给每个项目套 4×4 或 5×5 网格。
- **结尾收束方式按需选择**：
  - 可以用一个克制温暖的画面定格收尾；
  - 也可以在全部字幕结束后，从中心收束画面平滑拉远（如 `z ≈ 0.45–0.55`）绽放一张**清晰可读的主题总结全景图**（凝练全片 3–5 个核心视觉意象，而不是把几十个旧画框缩成看不清的小方格）；
  - 或在画区较少且使用 `persist: true` 时，直接拉远展现全部留驻画面。
- **不要画多余的跨幕连接箭头**：镜头顺着自然路径移动或溶切即可，强行在画区之间塞箭头容易在单幕露边、拉远杂乱。

## 二、场景结构与镜头能力

引擎同时支持传统 1D 横向画板（`panels: N` + `c.pan(n)`，见 `projects/assume-entropy`）和自由 2D 世界坐标系（`pos: [wx, wy]` + `c.at(dx, dy)`）：

```js
import { C, OBJ, person, path, L, rect, circ, arrow, axes, curve, POSES } from '#engine/lib.mjs';
import { heading, badge, card, spread, sparkle } from '#engine/common.mjs';

const myScene = {
  pos: [0, 0],                                          // 可选：场景原点在 2D 世界的位置（不同章可错开行，避免溶切穿帮）
  // persist: true,                                     // 可选：画完永久留驻（需配 bounds 裁剪包络盒）
  // bounds: [-400, -400, 4200, 1500],
  cams: e => [
    [e.S - .2, 0, { x: 640, y: 520, z: 1.22, trans: 'fade', d: .85 }],      // 柔光溶入 + 局部特写
    [e.T(2, -.2), 0, { x: 960, y: 540, z: 1.0, d: 1.3 }],                   // 拉远显全貌
    [e.T(5, -.3), 0, { x: 3100, y: 540, z: 1.0, d: 1.35, bend: [0, -110], dip: .90 }], // 弧线呼吸漫游
  ],
  draw(c, e) {
    const { T } = e;
    c.at(0, 0);                                         // 在本场景原点绘制
    ...
    c.at(2140, 0);                                      // 偏移到同场景相邻区域继续绘制
    ...
  },
};
export const SCENES = { my_id: myScene };               // 键名 = narration.json 的场景 id
```

镜头关键帧 `[t, panel, o]` 支持的全部参数：
- `wx, wy`：世界坐标镜头中心（若省略，则取 `scene.pos + panel * PANEL_STEP + (o.x ?? 960, o.y ?? 540)`）。
- `z`：缩放倍率（`> 1` 推近特写，`< 1` 拉远全景，指数平滑插值）。
- `d`：过渡时长（秒，默认平移 `1.3`、淡入淡出 `0.85`）。
- `trans`：`'pan'`（平滑移动）、`'fade'`（米白纸面柔光溶切）、`'cut'`（硬切，常用于片头首帧）。
- `bend: [dx, dy]`：二次贝塞尔弧线路径偏移，让镜头走柔和弧线。
- `dip: 0.88`：长距离移动中段轻微拉远再落焦，带来镜头呼吸感。

## 三、时间同步、防剧透与防裁切守则

- `T(i, off)`：第 `i` 句开始后 `off` 秒；`E(i, off)`：第 `i` 句结束后 `off` 秒；`S` / `Z` 为场景起止时间。
- **严格因果同拍、绝不抢跑剧透**：
  - 结论性标题和关键动作（如钟摆摆动、曲线反转、结果揭示）必须踩在对应那句话开口的瞬间发生，绝不提前十几秒挂出答案；
  - **`heading()` 下划线坑**：`heading(c, [['前半', C.ink], ['后半', C.green, { at: T(3) }]], T(0))` 会立刻按**两段总宽度**画出黄色下划线。两段间隔较长时，务必拆成两个带 `out` 的独立 `heading()`。
- **同位置切换防重影（`out` 默认淡出 `0.5s`）**：
  - 引擎里 `out` 默认耗时 `outDur = 0.5` 秒淡出到 0；
  - 在同一位置替换标题或元素时，新元素的 `at` 必须比旧元素的 `out` **至少晚 `0.55` 秒**（或给旧元素显式传入更短的 `outDur`），否则过渡瞬间会出现文字重叠重影。
- **特写与跟踪镜头防边缘半裁切**：
  - 当镜头推近局部（`z > 1`）或大幅横向跟踪时，全局顶部居中标题或上方无关元素容易半截卡在画面边缘；应在推近前将其 `out` 淡出，或把镜头中心移到干净区域，等拉远全览时再显现全局标题。
- **音画逐词卡点与宿主顺序**：
  - 一句话列举多个事物时，全部排在该句 `T(i)..E(i)` 时长内，不拖进下一句；
  - 次级动效（`zzz`、`sparkle`、`smoke`）的 `at` 必须**严格晚于其宿主图标的 `at + dur`**，避免床还没画完 `zzz` 先飘出来。
- **阶段演化同步清场**：在单舞台场景里从旧时代/旧状态切到新阶段时，相关的旧元素要同步 `out` 退场，避免出现新旧时代混拼同框。

## 四、坐标、色彩与构图

- 标准视口 `1920×1080`，局部左上角 `(0, 0)`；`c.at(dx, dy)` 相对场景原点偏移，`c.world()` 切到世界原点。
- **y > 940 是字幕区**，不要放内容（两行字幕会占到 `y ≈ 950–1050`）。若结尾在全部字幕淡出后再做拉远展示，即可用满整屏 `1920×1080`。
- 常规内容主体放在 `y = 200–890`，左右各留约 `100` 边距；大倍率拉远全景（如 `z ≈ 0.48`）里的外围文字和图标需按比例放大（如字号 `40–108`），确保缩小后依然清晰易读。
- 氛围衬底优先用**柔滑无框水彩晕染**（如 64 点低频周期扰动的柔和闭合色块 `closed(..., { noStroke: true, noShift: true, fop: .22 })`，避免低顶点锯齿或死板矩形框）。
- 颜色 `C.*`：主线用 `ink / red / green / blue / yellow / rust / gray`；柔色填充用 `pink / mint / sky / sand / soft / light / white / paper`。通常红色表消耗/问题/警示，绿色表积累/成长/解法，蓝色表思考/信息/客观，黄色表高光与强调。

## 五、常用接口与项目分层

- 快捷套路（`#engine/patterns.mjs`）：`titleIcon`、`iconRow`、`bulletList`、`compare`、`trend`、`quote`、`speaker`（适合快速起稿或极简信息段，复杂隐喻优先直接用底层接口手写定制画面）。
- 底层形状（`#engine/lib.mjs`）：`L`、`rect`、`circ`、`arc`、`dot`、`poly`、`closed`、`arrow`、`path`、`tf`、`axes`、`curve`。
- 内置图标 `OBJ.*()`（局部坐标约 ±100）：
  - 生活：`house mug steam sock bed sofa plate pan faucet drop toothbrush dog`
  - 建筑交通：`car boat bridge building mansion plane`
  - 物品：`coin envelope heart phone book pill bottle hourglass shelf magnifier piggy rope rock clay dumbbell camera ring party laptop guitar`
  - 自然：`sun cloud sprout weed tomato`
  - 工具符号：`toolbox wrench oilcan hammer brick gear clock scale battery calendar checklist tick cross flag stage mic note trophy bubble bucket`（慎用 `tomb`）
- `common.mjs`：`heading label badge card mark paperLines flakes spread zzz sparkle smoke shakeLines bulb shield umbrella toggle milk eraser mud wheel hospital desk`。
- 小人：`person(姿势)`（脚底在 `(0,0)`，身高约 225），姿势有 `stand happy wave point pointUp shrug sad think hips angry hold sitR slump` 及 `walkPose(相位, mood)`。
- **分层约定**：某项目专属的定制插画组件（如扇区时钟、波浪、冰山、地球仪、群山、铁盒、书签彩带、水彩晕染等）放在该项目自己的 `art.mjs` 里，不污染共用引擎 `engine/`。

## 六、必避的引擎硬坑

1. **禁止使用 SVG `opacity` 属性或带透明度的分组**：画面外的透明图层会让 `resvg` 崩溃。引擎已改用可继承的 `fill-opacity` / `stroke-opacity`；手写 `c.raw()` 也必须遵守，出片前务必跑 `./video.sh scan <项目>`。
2. **改了任何画面文字或字号，必须重跑 `./video.sh text <项目>`**：文字缓存按 `字体|字号|内容` 建键，漏跑会回退到慢速字体渲染。
3. **`rot` 绕局部原点 `(0, 0)` 旋转**：旋转矩形或图标时，务必把形状画在以 `(0,0)` 为中心的局部坐标（如 `rect(-w/2, -h/2, w, h)`），再通过 `{ x, y, rot }` 摆放，否则会飞出画面。
4. **`path()` 迷你解析器仅支持 `M L H V Q C Z`**：**不支持 `A` 椭圆弧命令**！画月牙、圆弧请用 `C` 三次贝塞尔或 `arc()`。
5. **`draw()` 每帧都会调用**：里面禁止重计算和 `Math.random()`，随机视觉效果用基于索引的确定性公式。
6. **`persist: true` 场景的 `freezeAt`**：场景结束后引擎默认在 `next + 3.0` 冻结为静态 SVG 缓存；若有周期摆动元素想停在特定姿态，可在场景上指定 `freezeAt: e => ...`。
