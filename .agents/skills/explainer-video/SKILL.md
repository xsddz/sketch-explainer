---
name: explainer-video
description: >-
  把文章（常为英文）做成中文讲解视频：改写配音稿、用程序绘制简笔画动画、预合成语音（本地 Qwen3-TTS）、渲染、配音，
  并写发布用的标题、简介和章节。也用于修改已有视频的措辞或画面、重新出片。
  当用户发来文章要求生成讲解视频，或要求修改 projects/ 下某个视频时使用。
---

# 讲解视频制作

工作区根目录就是本仓库（含 `video.sh`）。所有操作都通过 `./video.sh` 完成，用 `./video.sh help` 看全部命令。

参考文档（按需读取）：
- [writing-guide.md](references/writing-guide.md)：配音稿怎么写、措辞禁忌、标题和简介怎么写
- [scene-guide.md](references/scene-guide.md)：画面怎么写（坐标、接口、套路、图标清单、排版规则、常见坑）

参考范例：`projects/assume-entropy/`（22 分钟成片，18 个场景，几乎用到了引擎的全部能力）。

## 做一个新视频

1. **新建项目**：`./video.sh new <英文短名>`，填写 `project.json`：原文标题、作者、链接、`output`（成品文件名，可用中文）、`video_title`。
2. **写分镜脚本和配音稿**（读 writing-guide.md）：
   - 先写 `script.md`：核心比喻、场景划分、每幕要点和画面构想。
   - 再写 `narration.json`：每个场景一个 `id`、一个 `title`（用作章节名）、若干句 `cues`。
   - 长文章先把脚本给用户过目，确认后再继续。
3. **合成语音**：`./video.sh synth <项目>`，输出句数和总时长。时长明显过长就精简稿子。
4. **写画面** `scenes.mjs`（读 scene-guide.md）：优先用 `#engine/patterns.mjs` 的套路，不够再用底层接口；场景键名必须和 `narration.json` 的 id 一一对应。
5. **逐场景检查**：
   - 先运行 `./video.sh text <项目>`。
   - 再用 `./video.sh preview <项目> scene <id> 9` 生成预览图，用 read_file 查看每张。
   - 检查重叠、出界、空场、字幕区被占、镜头走太早等问题，修好再看。
6. **出片**：
   - 依次运行 `./video.sh scan <项目>`、`./video.sh render <项目>`、`./video.sh dub <项目>`、`./video.sh check <项目>`、`./video.sh chapters <项目>`。
   - 也可以一条 `./video.sh all <项目>` 跑完。
   - `check` 报的问题必须处理，包括不当措辞的警告。
7. **发布信息**：按 writing-guide.md 写 `简介.md`，内容包括标题、简介、标签；章节取自 `out/章节.txt`。
8. **汇报**：给出成品链接、时长、检查结果，提醒用户可以调整的地方，比如语速、声音、背景音乐（`./video.sh dub <项目> --bgm 音乐.mp3`）。

## 修改已有视频

1. 先把 `out/` 里的成品移到 `out/v<N>/` 留档。
2. 改配音稿时**尽量保持每个场景的句数不变**。画面用 `T(i)` 按句子序号定时，增删句子会让后面的动画错位；必须增删时，要同步调整该场景的 `T(i)` 引用。
3. 按改动范围决定重跑哪些步骤：
   - 改了配音稿或声音：`synth` → `text` → 预览改动的场景 → `render` → `dub` → `check` → `chapters`。只有改动的句子会重新合成，其余命中缓存。
   - 只改了画面：`text` → 预览 → `render` → `dub` → `check`。
4. 全局搜一遍同类措辞：配音稿、画面文字、`script.md`、`简介.md` 都要一起改，不要只改用户点名的那一处。

## 必须遵守

- **机器安全**：只用 `./video.sh render` 渲染，它会检查机器、限制并发和编码线程、以后台优先级运行，过载时自动暂停。
  - 不要自己并行启动多个渲染、扫描或编码进程。
  - 不要去掉 ffmpeg 的 `-threads` 限制。
  - 曾经因为 9 路渲染、每路编码器不限线程，屏幕卡死，系统看门狗把电脑重启了。
- **沙盒**：在 Antigravity 沙盒里，`synth` 要合成新句子时需要读取 `~/.cache/huggingface` 的模型并使用 GPU，要用 `BypassSandbox: true` 单独运行。其他步骤都在沙盒内运行，包括 `dub`：它只用到项目内的 `.cache/voice`。
- **首次使用**：如果没有 `.venv`，先运行 `./video.sh setup`。这一步需要网络，要用 `BypassSandbox: true`。
- **长任务**：`render` 和 `all` 放到后台运行，并设置 `NotificationTimeoutSeconds`。不要用 sleep 轮询。
- **措辞**：遵守 writing-guide.md 的禁忌。`config.json` 的 `bannedWords` 是兜底检查，不能代替判断。
- **署名**：简介必须注明原作者、原文链接，并说明"画面与配音由 AI 辅助制作"。
