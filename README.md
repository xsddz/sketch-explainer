# sketch-explainer

把一篇文章或一个故事做成**手绘风中文视频**：讲解类、故事类都可以。口语化配音、程序绘制的简笔画动画、字幕、背景音乐和音效，全部在本机完成。

## 流水线

```mermaid
flowchart LR
  A["稿子<br>narration.json"] --> B["synth<br>预合成语音、排时间轴"]
  B --> C["scenes.py<br>按时间绘制画面"]
  C --> D["render<br>渲染无声视频 + 字幕"]
  D --> E["dub<br>人声 + 音乐 + 音效混音"]
  E --> F["check / chapters<br>检查成品、生成章节"]
```

先合成语音、量出每句真实时长，再按时长画动画，所以画面和配音天然对齐。

- 语音：本地 Qwen3-TTS 模型（Apple Silicon 上用 MLX 运行），不需要 API 密钥。
- 画面：Python + Skia 逐帧绘制。手绘线条、排线涂色、蜡笔颗粒、水彩晕染、模糊投影、多种转场都可用。
- 声音：背景音乐和音效都可以由程序合成，不需要联网，也可以换成自己的音频文件。

## 目录

```
sketch-explainer/
├── video.sh              流水线入口（所有操作都从这里）
├── config.json           全局配置：语音模型、字体、不当措辞列表
├── pyproject.toml        Python 依赖（由 uv 管理）
├── sketch/               引擎（Python + Skia）
│   ├── style.py          系列风格：调色板、字体、线条默认值
│   ├── geom.py rough.py  形状与手绘抖动
│   ├── canvas.py         绘制：逐笔画出、填色方式、文字、图层特效
│   ├── motion.py         缓动、关键帧轨道
│   ├── character.py      角色动作工具：挤压拉伸、眨眼、走路起伏（不提供现成角色）
│   ├── stage.py frame.py 场景注册、镜头与转场、字幕、画面合成
│   ├── render.py         分段渲染（可续跑、自动适配机器、过载暂停）
│   ├── voice.py synth.py 语音合成与时间轴
│   ├── dub.py            混音：人声 + 背景音乐（自动避让人声）+ 音效
│   ├── sounds.py music.py 程序合成的音效与背景音乐
│   └── preview / check / chapters / audition
├── templates/project/    新项目模板
├── projects/<项目>/      每期一个项目（不纳入版本管理）
│   ├── project.json      标题、作者、输出文件名、音乐、风格参数
│   ├── narration.json    稿子（每句 = 一条字幕，可插入无对白节拍）
│   ├── voices.json       讲述者和角色的声音
│   ├── scenes.py art.py  画面代码、本期专用的图形和角色
│   ├── script.md 简介.md 导演阐述与分镜、发布信息
│   └── build/ preview/ out/
└── .agents/skills/sketch-video/   给 Antigravity 用的技能说明（系列风格、讲解与故事两种体裁）
```

## 常用命令

```bash
./video.sh new 新项目            # 从模板新建项目
./video.sh all 新项目            # 一键：合成语音 → 渲染 → 混音 → 检查 → 章节

# 分步（改动后只跑需要的步骤）
./video.sh synth 新项目          # 改了稿子或配音声音后
./video.sh listen 新项目         # 只听配音，画画面之前先听
./video.sh preview 新项目 scene opening 6
./video.sh preview 新项目 scene opening 6 --bare   # 无字版：只看画面能不能讲清楚
./video.sh texts 新项目          # 按场景统计画面文字
./video.sh render 新项目         # 全片；./video.sh render 新项目 60 90 只渲染片段
./video.sh dub 新项目            # 改了音乐或音效后，只需重跑这一步
./video.sh check 新项目
./video.sh sounds                # 试听全部内置音效和背景音乐
./video.sh help
```

## 用 Antigravity 做新视频

把这个目录设为工作区，然后把文章或故事发给 Antigravity，说"用 sketch-explainer 做一期视频"。它会按 [技能说明](.agents/skills/sketch-video/SKILL.md) 完成：改写稿子 → 构思并绘制画面 → 出片 → 写标题和简介。

系列的识别度来自统一的手绘风格（纸面、线条、配色、字体、动作手感）。构图、镜头、转场每一期都从内容出发重新设计，见 [style.md](.agents/skills/sketch-video/style.md)。

## 渲染

渲染前会检查机器（核心数、内存、负载、是否用电池），自动选择并发数，并以 macOS 后台优先级运行；渲染中负载过高或内存不足会自动暂停。渲染按 10 秒分段，中断后再运行会接着渲染；画面代码或时间轴改了，受影响的旧段落会自动作废。

| 档位 | 用法 | 10 核 M5 上 |
|---|---|---|
| balanced（默认） | `./video.sh render 项目` | 4 个任务 × 2 个编码线程 |
| quiet | `PROFILE=quiet ./video.sh render 项目` | 1 × 2，几乎没有风扇声 |
| fast | `PROFILE=fast ./video.sh render 项目` | 6 × 1（用电池时自动降级） |

> [!WARNING]
> 不要绕过 `video.sh` 直接开很多渲染进程，也不要去掉编码线程限制。曾经因为同时开了 9 路渲染、编码器不限线程（一百多个线程挤在 10 个核上），屏幕卡死触发系统看门狗，电脑直接重启。

## 声音

- **配音**：每个项目的 `voices.json` 配置讲述者和角色的声音。`./video.sh speakers` 列出预设音色，也可以用 `"design": "一句话描述声音"` 自定义。稿子里一句话以 `[角色名]` 开头，就用该角色的声音，字幕不显示标签。
- **读音修正**：`project.json` 里写 `"lexicon": {"GRH": "广义黎曼猜想"}`。
- **背景音乐**：`project.json` 里写 `"music": {"style": "musicbox", "vol": 0.15}`，风格有 `musicbox`、`kalimba`、`pad`；也可以用自己的文件 `{"file": "music/x.mp3"}`。说话时自动压低。
- **音效**：在场景里声明，如 `sfx=lambda e: [sfx(e.T(2), 'whoosh')]`。共有 16 个内置音效，也可以用项目里的音频文件。

## 依赖与安装

- macOS（Apple Silicon）
- [uv](https://docs.astral.sh/uv/)（管理 Python 环境）
- 系统字体：手写体 Hannotate SC、黑体 Hiragino Sans GB

早期项目（`scenes.mjs`）用的是 Node 旧引擎，已从主分支移除。需要重新渲染时：`git checkout legacy-node`，在那个版本里操作（需要 Node.js），完成后 `git checkout main`。

首次使用运行 `./video.sh setup`：
1. 创建 `.venv`（skia-python、mlx-audio 等）；
2. 复制 `bin/ffmpeg`；
3. 下载语音模型（约 2–4 GB，存放在 `~/.cache/huggingface`）。

语音缓存在 `.cache/voice/`，同一句话、同一声音只合成一次。语音部分移植自 hn-dub，缓存格式兼容：hn-dub 以前合成过的句子会自动继承。
