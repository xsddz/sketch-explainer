# sketch-explainer

把一篇文章或一个故事做成**手绘风中文视频**：讲解类、故事类，口语化配音、简笔画动画、字幕，一条命令出片。

已有作品：`assume-entropy`（《生活这台机器是怎样运行的》）、`one-hour-morning`（《每天 1 小时，一年能改变什么》）、`tortoise-and-hare`（《龟兔赛跑》）。

## 流水线

```mermaid
flowchart LR
  A["配音稿<br>narration.json"] --> B["synth<br>预合成语音、排时间轴"]
  B --> C["scenes.mjs<br>按时间画简笔画"]
  C --> D["text<br>文字转路径缓存"]
  D --> E["render<br>渲染无声视频 + 字幕"]
  E --> F["dub<br>排音轨、合成配音成品"]
  F --> G["check / chapters<br>检查成品、生成章节"]
```

先合成语音、量出每句真实时长，再按时长画动画，所以画面和配音天然对齐；配音时直接复用缓存，几秒钟完成。语音用本地的 Qwen3-TTS 模型（Apple Silicon 上用 MLX 运行），不需要 API 密钥，也不依赖外部工具。

## 目录

```
sketch-explainer/
├── video.sh              流水线入口（所有操作都从这里）
├── config.json           全局配置：语音模型、字体、不当措辞列表
├── pyproject.toml        Python 依赖（语音部分，由 uv 管理）
├── engine/               通用引擎（所有项目共用）
│   ├── lib.mjs           绘图引擎：手绘线条、小人、约 60 个图标、坐标图
│   ├── common.mjs        小工具：标题、序号、卡片、特效
│   ├── frame.mjs         场景排布、镜头、字幕
│   ├── voice.py          本地语音合成（Qwen3-TTS）、读音规整、逐句缓存
│   ├── synth.py          预合成配音、排时间轴
│   ├── dub.py            排音轨、合进视频（可加背景音乐）
│   ├── render.mjs        渲染（自动检测机器、限制并发、过载暂停）
│   └── textcache / preview / scan / check / chapters / bench_cfg
├── templates/project/    新项目模板（空白场景）
├── projects/<项目>/      每篇文章一个项目
│   ├── project.json      原文信息、输出文件名
│   ├── narration.json    配音稿（每句 = 一条字幕）
│   ├── voices.json       旁白声音
│   ├── scenes.mjs        画面代码
│   ├── script.md         分镜脚本（可选）
│   ├── 简介.md           发布用标题、简介、标签
│   ├── build/            中间文件：时间轴、文字缓存
│   ├── preview/          抽帧预览图
│   └── out/              成品：无声视频、字幕、配音成品、章节.txt
└── .agents/skills/sketch-video/      给 Antigravity 用的技能说明（系列风格、讲解与故事两种体裁）
```

## 常用命令

```bash
./video.sh new 新文章            # 从模板新建项目
./video.sh all 新文章            # 一键：合成语音 → 文字缓存 → 崩溃检查 → 渲染 → 配音 → 检查 → 章节

# 分步（改动后只跑需要的步骤）
./video.sh synth 新文章          # 改了配音稿或声音后
./video.sh text 新文章           # 改了画面文字后
./video.sh preview 新文章 scene intro 6
./video.sh render 新文章         # 全片；./video.sh render 新文章 60 90 只渲染片段
./video.sh dub 新文章
./video.sh check 新文章
./video.sh chapters 新文章
./video.sh help
```

## 用 Antigravity 做新视频

把这个目录设为工作区，然后把文章或故事发给 Antigravity，说"用 sketch-explainer 做一期视频"。它会按 [技能说明](.agents/skills/sketch-video/SKILL.md) 完成：改写稿子 → 构思并绘制画面 → 出片 → 写标题和简介。

系列的识别度来自统一的手绘风格（纸面、线条、配色、字体、动作手感），构图、镜头、转场每一期从内容出发重新设计，见 [style.md](.agents/skills/sketch-video/style.md)。

## 渲染配置

渲染前会检查机器（核心数、内存、负载、是否用电池），自动选择并发数，并以 macOS 后台优先级运行；渲染中负载过高或内存不足会自动暂停。

| 档位 | 用法 | 10 核 M5 上 | 速度 / CPU |
|---|---|---|---|
| balanced（默认） | `./video.sh render 项目` | 4 任务 × 2 编码线程 | 约 160 帧/秒，CPU 约 72% |
| quiet | `PROFILE=quiet ./video.sh render 项目` | 1 × 2 | 约 60 帧/秒，CPU 约 27% |
| fast | `PROFILE=fast ./video.sh render 项目` | 6 × 1（用电池时自动降级） | 约 180 帧/秒，CPU 约 83% |

换了机器可以用 `./video.sh bench 项目` 重新测速。22 分钟的视频用 balanced 渲染约 4 分钟。

> [!WARNING]
> 不要绕过 `video.sh` 直接开很多渲染进程，也不要去掉编码线程限制。曾经因为同时开了 9 路渲染、编码器不限线程（一百多个线程挤在 10 个核上），屏幕卡死触发系统看门狗，电脑直接重启。

## 依赖

- macOS（Apple Silicon），Node.js 20+
- [uv](https://docs.astral.sh/uv/)（管理 Python 环境）
- 系统字体：手写体 Hannotate SC、黑体 Hiragino Sans GB

首次使用运行 `./video.sh setup`：创建 `.venv`（mlx-audio 等），复制 `bin/ffmpeg`，安装 Node 依赖，下载语音模型（约 2–4 GB，存放在 `~/.cache/huggingface`）。

语音缓存在 `.cache/voice/`，同一句话、同一声音只合成一次。语音部分移植自 hn-dub，缓存格式兼容：hn-dub 以前合成过的句子会自动继承，不必重新合成。

## 声音

- 每个项目的 `voices.json` 配置旁白声音；`./video.sh speakers` 列出预设音色，也可以用 `"design": "一句话描述声音"`。
- 多角色：配音稿里一句话以 `[角色名]` 开头，就用该角色的声音（字幕不显示标签）。
- 读音修正：`project.json` 里写 `"lexicon": {"GRH": "广义黎曼猜想"}`。
- 背景音乐：`./video.sh dub 项目 --bgm 音乐.mp3 [--bgm-vol 0.1]`，说话时自动压低。
