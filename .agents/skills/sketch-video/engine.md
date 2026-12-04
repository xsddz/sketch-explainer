# 引擎说明

画面由 `engine/` 里的引擎逐帧绘制：每一帧调用所有可见场景的 `draw(c, e)`，生成 SVG，再由 resvg 渲染成像素。这里只说明**能做什么**和**不能做什么**，不提供版式套路。

## 配音稿格式（narration.json）

```json
{ "scenes": [
  { "id": "meet", "title": "章节名（可留空）", "cues": [
    "[旁白] 森林里，有一只兔子。",
    { "beat": 2.5 },
    { "text": "[小兔] 喂，慢吞吞！", "pause": 1.2 },
    "它跑起来——嗖！"
  ]}
]}
```

- 字符串就是一句话（字幕和配音的单位）。开头写 `[角色名]` 就用 `voices.json` 里那个角色的声音，字幕里不显示标签。
- `{ "beat": 秒 }`：不说话的节拍，留给画面表演。**节拍不占句子序号**，`T(i)` 仍按说话的句子计数；画面里用 `B(k, off)` / `BE(k, off)` 取场景内第 k 个节拍的开始 / 结束时间。
- `{ "text": "...", "pause": 秒 }`：指定这句话之后停多久，覆盖默认停顿。
- 默认停顿：以"，：；"结尾的句子后停得短，其他停得长。整体节奏可在 `project.json` 的 `timing` 里调：`lead`、`sceneGap`、`tail`、`pauseComma`、`pauseStop`。
- 读音修正：`project.json` 的 `lexicon`，如 `{"GRH": "广义黎曼猜想"}`，只影响读音。

## 场景结构（scenes.mjs）

```js
import { C, OBJ, person, path, L, rect, circ, arrow, closed, axes, curve, POSES } from '#engine/lib.mjs';

const meet = {
  pos: [0, 0],          // 可选：场景原点在世界坐标里的位置
  // panels: 3,         // 可选：传统横排画板，配合 c.pan(n)
  // persist: true,     // 可选：画完后永久留在世界里（需配 bounds）
  cams: e => [[e.S - .2, 0, { x: 960, y: 540, z: 1 }]],
  draw(c, e) {
    const { T, E, S, Z } = e, t = c.t;
    c.at(0, 0);
    ...
  },
};
export const SCENES = { meet };   // 键名 = narration.json 的场景 id
```

**时间**：`T(i, off)` 是第 i 句开始后 off 秒，`E(i, off)` 是第 i 句结束后 off 秒；`S` / `Z` 是场景的开始和结束；`c.t` 是当前时间。

**位置**：每块画面 1920×1080。`c.at(dx, dy)` 相对场景原点偏移，`c.pan(n)` 切到第 n 块横排画板，`c.world()` 切到世界原点。

**镜头关键帧** `[时间, 画板号, 参数]`：
- 位置与缩放：`x`、`y`（相对画板）或 `wx`、`wy`（世界坐标），`z` 缩放（大于 1 推近）。
- `d`：过渡用时（秒）。
- `trans`：`'pan'`（移动）、`'fade'`（纸面溶切）、`'cut'`（硬切）。
- `bend: [dx, dy]`：弧线路径；`dip`：长距离移动时中途轻微拉远。

## 绘图接口

- **画**：`c.draw(形状, { at, dur, x, y, s, rot, color, w, out, outDur, op, instant, fadeIn, rough, fillDelay })`，线条按笔画逐渐画出，填色随后跟上。
- **写**：`c.text(文字, x, y, { at, size, anchor, color, font, out, rot })`，`y` 是基线，文字从左到右显现。多色文字用 `c.textRow([[文字, 颜色], ...], x, y, o)`。
- **形状**（局部坐标）：`L`、`rect(x,y,w,h,{r,fill})`、`circ(cx,cy,rx,ry,{fill})`、`arc`、`dot`、`poly`、`closed(pts,{fill})`、`arrow`、`path('M L H V Q C Z')`、`tf`（整体变换）、`axes`、`curve`。形状选项：`fill`、`fop`（填充透明度）、`noStroke`、`noShift`、`dash`、`w`、`color`、`rough`（抖动幅度，0 为不抖）。
- **现成素材**（可用，但鼓励按这一期的需要现画）：
  - `OBJ.*()`：约 60 个简单物件，局部坐标约 ±100，清单见 `engine/lib.mjs`；
  - `person(姿势)`：圆头小人，脚底在原点，身高约 225；
  - `common.mjs` 里有一些小工具。
- **项目专用图形**放在该项目的 `art.mjs`；只有确实通用、且不带版式倾向的东西才放进 `engine/`。

## 硬限制

1. **不要用 SVG `opacity` 属性或带透明度的分组**：画面外的透明图层会让 resvg 崩溃，整个渲染进程直接中止。引擎改用 `fill-opacity` / `stroke-opacity`，手写 `c.raw()` 时同样要遵守。出片前跑 `./video.sh scan <项目>`。
2. **改了任何画面文字或字号，都要重跑 `./video.sh text <项目>`**。文字是预先转成路径缓存的，漏跑会让渲染速度暴跌。
3. **`rot` 绕局部原点旋转**：要旋转的东西，以 `(0, 0)` 为中心来画，再用 `x`、`y`、`rot` 摆放。
4. **`path()` 只支持 `M L H V Q C Z`**，不支持 `A` 弧线命令，圆弧用 `arc()` 或贝塞尔曲线。
5. **`draw()` 每帧都会调用**：不要在里面做重计算，也不要用 `Math.random()`；需要随机效果时，用基于序号的确定性公式。
6. **字幕区**：`y > 940` 留给字幕，字幕可能占两行（约 950–1050）。所有字幕结束之后的画面可以用满整屏。
7. **淡出时间**：`out` 默认用 0.5 秒淡出。在同一位置替换元素时，新元素要晚于旧元素淡出完成，否则会重影。
8. **留驻场景**：`persist: true` 的场景结束后会冻结成静态缓存，有周期动作的元素可以用 `freezeAt` 指定冻结时刻。

## 预览与检查

- `./video.sh preview <项目> scene <id> [张数]`：某个场景均匀抽帧拼图。
- `./video.sh preview <项目> t <秒> ...`：指定时间点抽帧，适合看关键帧故事板。
- 预览图在 `<项目>/preview/`，用 `read_file` 查看。重点看：重叠、出界、字幕区被占、动作抢在旁白之前、特写时边缘被裁切、新旧元素重影。
