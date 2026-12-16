# 引擎说明

画面由 `sketch/`（Python + Skia）逐帧绘制：每一帧调用当前可见场景的绘制函数，直接画到画布上。这里只说明**能做什么**和**不能做什么**，不提供版式套路。

早期项目（有 `scenes.mjs` 的）用的是已移除的 Node 旧引擎，保留在 Git 标签 `legacy-node` 里。

## 配音稿格式（narration.json）

```json
{ "scenes": [
  { "id": "opening", "title": "章节名（可留空）", "cues": [
    "第一句话。",
    { "beat": 2.5 },
    { "text": "[角色A] 第二句话。", "pause": 1.2 },
    "第三句话。"
  ]}
]}
```

- 字符串就是一句话（一句字幕和一段配音）。开头写 `[角色名]` 就用 `voices.json` 里那个角色的声音，字幕里不显示标签。
- `{ "beat": 秒 }`：不说话的节拍，这段时间只有画面。**节拍不占句子序号**；画面里用 `e.B(k)` / `e.BE(k)` 取第 k 个节拍的开始 / 结束时间。
- `{ "text": "...", "pause": 秒 }`：指定这句话之后停多久。
- 默认停顿：以"，：；"结尾停得短，其他停得长。整体节奏在 `project.json` 的 `timing` 里调：`lead`、`sceneGap`、`tail`、`pauseComma`、`pauseStop`。
- 读音修正：`project.json` 的 `lexicon`，如 `{"GRH": "广义黎曼猜想"}`，只影响读音。
- 数字写成汉字（"二十分钟"），TTS 读得更稳；画面上可以用阿拉伯数字。
- 正文不用英文缩写（写"人工智能"，不写"AI"）；必须用的，在 `lexicon` 里注明读音。
- 破折号"——"在合成前会换成逗号，不会读成拖长音；需要拖长或停顿时，用标点、`pause` 或 `beat`，合成后用 `./video.sh listen` 听一遍确认。
- 语速约每秒 3.5 个字，可以用来估算时长；实际时长以 `synth` 的结果为准。

## 场景（scenes.py）

```python
from sketch import *

@scene(cams=lambda e: [cam(e.S - .2, 960, 540), cam(e.T(2), 1300, 600, z=1.6, d=2)],
       sfx=lambda e: [sfx(e.T(1, .4), 'pop')])
def opening(c, e):       # 函数名 = narration.json 的场景 id
    c.draw(circ(960, 540, 120, fill='sand'), at=e.T(0, .2))
```

`@scene` 的参数：
- `cams`：镜头关键帧函数，返回 `[cam(...), ...]`，坐标相对场景原点。不写时，镜头对准场景原点处的 1920×1080 画面。
- `pos=(wx, wy)`：场景原点在世界里的位置。不写时，场景按顺序沿 x 轴排开，每个占 `span`（默认 2200）宽。
- `keep=True`：场景结束后仍留在世界里，镜头回来还能看到。
- `sfx`：音效函数，返回 `[sfx(...), ...]`，见下文"声音"。
- `trans`：进入这个场景的默认转场。

**时间**：`e.T(i, off)` 是第 i 句开始后 off 秒，`e.E(i, off)` 是第 i 句结束后 off 秒，`e.D(i)` 是第 i 句的时长；`e.B(k)` 是第 k 个无对白节拍的开始；`e.S` / `e.Z` 是场景开始 / 结束，`e.next` 是下一场景开始；`c.t` 是当前时间。

**位置**：每块画面 1920×1080，左上角为 (0, 0)。`c.at(dx, dy)` 把原点移到相对场景原点的位置；`c.world()` 切到世界原点。

**镜头** `cam(t, x, y, z=1, d=None, trans=None, bend=None, dip=0, world=False, **opts)`：
- `t` 时刻开始，用 `d` 秒移动到 `(x, y)`，缩放 `z`（大于 1 推近）。
- `trans`：
  - `'pan'` 移动（默认）、`'cut'` 硬切、`'fade'` 经纸面溶切；
  - `'dissolve'` 新旧画面直接交叠；
  - `'iris'` 圆形展开，可加 `at=(sx, sy)` 指定屏幕坐标中心；
  - `'wipe'` 手绘毛边擦除，可加 `dir='right'|'left'|'down'|'up'`。
  - 其他转场（任意形状的遮罩揭示、形状变形接下一个画面、翻页……）用 `c.layer(clip=形状)`、`c.screen` 或 `c.raw` 自己实现。某种做法被证明通用时，再补进引擎。
- `bend=(dx, dy)`：沿弧线移动；`dip<1`：长距离移动时中途轻微拉远。

## 绘图接口

**画** `c.draw(形状, at=0, dur=None, x=0, y=0, s=1, sx=None, sy=None, rot=0, color=None, w=None, out=None, out_dur=.5, op=1, instant=False, fade_in=None, rough=None, fill_delay=.7, together=False)`
- 线条按笔画顺序逐渐画出，填色随后跟上；`together=True` 时所有笔画同时进行。
- `rot` 单位为度，绕局部原点旋转；`sx`、`sy` 可以分别缩放，用于挤压拉伸。

**写** `c.text(文字, x, y, at=0, size=44, anchor='start', color='ink', font='hand', out=None, op=1, dur=None, instant=False, halo=None, rot=0)`
- `y` 是基线，`font` 为 `'hand'`（手写）或 `'sans'`（黑体）。
- 多色文字用 `c.text_row([(文字, 颜色), ...], x, y, ...)`。

**形状**（局部坐标，返回字典或字典列表）：
- 基本形：`L`、`poly`、`closed`、`rect(x, y, w, h, r=0)`、`circ(cx, cy, rx, ry)`、`arc`、`dot`；
- 路径：`path('SVG 路径')`，支持 `M L H V Q C S T A Z`，返回列表；
- 其他：`arrow`、`blob(cx, cy, rx, ry, seed)`（不规则色块）、`axes` / `curve`（坐标图）、`tf`（整体变换）、`bbox`。

**形状样式**：
- 颜色与线：`fill`、`fop`（填色透明度）、`color`、`w`、`rough`（抖动幅度，0 为不抖）、`dash=(16, 12)`、`op`、`no_stroke`、`no_shift`。
- 填色方式 `fstyle`：
  - `'flat'` 平涂（默认）；
  - `'hatch'` 排线，可用 `hatch={'angle', 'gap', 'w'}` 调整；排线会一根根涂上去；
  - `'crayon'` 蜡笔颗粒，`grain` 控制留白多少；
  - `'wash'` 水彩晕染，`soft` 控制边缘柔和度。

**图层与特效**：
- `with c.layer(op=, blur=, blend=, clip=, shadow=, bounds=):` 把一组内容作为整体处理：
  - `op` 整组透明度，`blur` 模糊，`clip` 遮罩形状，`shadow=dict(dx, dy, blur, color, op)` 投影；
  - `blend` 混合模式：`multiply`、`screen`、`overlay`、`soft` 等。
  - 用模糊或投影时，请填 `bounds=(x0, y0, x1, y1)`，渲染会快很多。
- `c.grade(颜色, op, blend='multiply')`：给整个画面叠一层色调。只在本场景的时间段内生效。
- `c.screen(fn)`：在屏幕坐标里画东西，不随镜头移动。`fn(cv, t)`。
- `c.raw(fn)`：直接使用 Skia 画布 `fn(cv)`。任何引擎没有封装的效果都可以这样实现。

**动作与角色**（`sketch` 里直接可用）：
- 缓动：`ease`、`ease_in`、`ease_out`、`back`（冲过头再回来）、`spring`（弹簧）、`smooth`。
- 数值：`lerp(a, b, u)` 线性插值，`clamp(x, lo=0, hi=1)` 限幅。
- 进度与节奏：`prog(t, a, d)`、`spread`、`wave`。
- `track(t, [(时刻, 值), ...], blend=.3)`：关键帧轨道。值可以是数字、元组或姿势字典，到点后平滑过渡；`mix_pose(a, b, u)` 直接混合两个姿势字典。
- `squash(t, at)`：落地或撞击后的挤压回弹，返回 `(sx, sy)`。
- `blink(t, seed)`：是否在眨眼。`bob(t)`：走路时身体的上下起伏。
- 引擎不提供现成的角色。需要角色时，按这一期的内容在项目的 `art.py` 里自己画，写成"参数 → 形状列表"的函数（姿势、表情都是参数），用 `track()` 在姿势之间过渡。

**系列风格常量**：
- `C`：调色板，`col(颜色, 透明度)` 转换成 Skia 颜色；`mixc(颜色a, 颜色b, u)` 在两个颜色之间混色，结果可以直接当颜色用（`fill=mixc('sky', 'sand', .3)`）；
- `font(名称, 字号)`、`measure(文字, 字号)`：字体和文字宽度。

## 声音

- **背景音乐**：`project.json` 的 `music`。
  - 程序合成：`{"style": "musicbox"|"kalimba"|"pad", "vol": .15, "tempo": 76, "seed": 1, "duck": .55}`；
  - 自己的音乐文件：`{"file": "music/x.mp3", "vol": .15}`。
  - 说话时自动压低。不写 `music` 就没有背景音乐。
- **音效**：场景的 `sfx=lambda e: [sfx(时刻, 名称, vol=.6, pitch=1, ...)]`。
  - 名称可以是内置音效：`whoosh swish pop boing ding chime sparkle tada step steps tap thud tick snore rise fall`；
  - 也可以是项目里的音频文件路径。
- 试听全部内置声音：`./video.sh sounds`，文件生成在 `试听/`。
- 只听配音（不需要先渲染画面）：`./video.sh listen <项目>` → `out/<成品名>_听稿.wav`。

## 硬限制与注意

1. **绘制函数每帧都会调用**：不要在里面做重计算，也不要用 `random`；需要随机效果时，用基于序号的确定性公式，或者固定 `seed`。
2. **字幕区**：`y > 940` 留给字幕，字幕可能占两行（约 950–1050）。所有字幕结束之后的画面可以用满整屏。
3. **淡出时间**：`out` 默认用 0.5 秒淡出。在同一位置替换元素时，新元素要晚于旧元素淡出完成，否则会重影。
4. **场景可见时间**：场景从 `S - 1.6` 秒开始绘制，到下一场景开始后 2.2 秒停止（`keep=True` 的场景一直保留）。转场需要的话，可以让前一个场景的内容在这段时间里自然退场。
5. **渲染可续跑**：渲染按 10 秒分段，中断后再运行会接着渲染。画面代码或时间轴一变，旧段落自动作废。

## 预览与检查

- `./video.sh preview <项目> scene <id> [张数]`：场景均匀抽帧拼图；`t <秒> ...` 指定时间点；加 `--full` 另存原尺寸 PNG；加 `--bare` 出无字版（隐藏字幕和全部画面文字），文件名带"_无字"。
- 预览图在 `<项目>/preview/`，用 `read_file` 查看。重点看：重叠、出界、字幕区被占、动作抢在旁白之前、特写时边缘被裁切、新旧元素重影。
- `./video.sh texts <项目>`：按场景统计画面文字（不含字幕），偏多的场景会标出来。不需要先渲染。
- `./video.sh check <项目>`：检查成品，同时输出画面文字统计，并扫描画面和字幕里的不当措辞。
