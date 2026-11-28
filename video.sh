#!/bin/zsh
# video.sh —— 讲解视频流水线入口
#
#   ./video.sh setup                         首次安装：Python 环境、ffmpeg、Node 依赖、语音模型
#   ./video.sh new <项目名>                  从模板新建项目 projects/<项目名>
#   ./video.sh synth <项目>                  预合成配音、排时间轴（改了 narration.json / voices.json 后运行）
#   ./video.sh text <项目>                   画面文字转路径缓存（改了任何画面文字后运行）
#   ./video.sh preview <项目> scene <id> [n] 抽帧预览某个场景 → <项目>/preview/<id>.jpg
#   ./video.sh preview <项目> t <秒> ...     抽指定时间点
#   ./video.sh scan <项目> [步长]            抽查会导致渲染崩溃的帧（默认每 6 帧查一帧）
#   ./video.sh render <项目> [t0 t1]         渲染无声视频 + 字幕（带 t0 t1 只渲染片段）
#   ./video.sh dub <项目> [--bgm 音乐]       配音 → out/<输出名>_配音.mp4（可加背景音乐）
#   ./video.sh check <项目>                  检查成品（时长、规格、解码、不当措辞）
#   ./video.sh chapters <项目>               生成章节时间点 → out/章节.txt
#   ./video.sh all <项目>                    synth → text → scan → render → dub → check → chapters
#   ./video.sh bench <项目> ["1x2 4x2 6x1"]  测试不同并发配置的速度和 CPU 占用
#   ./video.sh speakers                      列出可用音色
#
# <项目> 可以是 projects/ 下的名字，也可以是项目目录路径。
# 渲染相关环境变量：PROFILE=balanced（默认）|quiet|fast，JOBS=N，FF_THREADS=N
set -e
ROOT=${0:A:h}
cd "$ROOT"
cmd=${1:-help}; [[ $# -gt 0 ]] && shift

json() { node -e "const j=JSON.parse(require('fs').readFileSync(process.argv[1],'utf8'));const v=process.argv[2].split('.').reduce((o,k)=>o?.[k],j);console.log(v??'')" "$1" "$2"; }
PY=$ROOT/.venv/bin/python
need_py() { [[ -x $PY ]] || { echo "还没有 Python 环境：先运行 ./video.sh setup"; exit 1; }; }

resolve() {
  local p=$1
  [[ -z $p ]] && { echo "缺少项目名。现有项目：$(ls "$ROOT/projects" | tr '\n' ' ')" >&2; exit 1; }
  if [[ -f $p/project.json ]]; then echo ${p:A}
  elif [[ -f $ROOT/projects/$p/project.json ]]; then echo $ROOT/projects/$p
  else echo "找不到项目：$p（现有：$(ls "$ROOT/projects" | tr '\n' ' ')）" >&2; exit 1; fi
}
need_project() { P=$(resolve "$1"); export VIDEO_PROJECT=$P; NAME=$(json "$P/project.json" output); NAME=${NAME:-${P:t}}; }
step() { print -P "\n%F{blue}▶ $1%f"; }

case $cmd in
  new)
    [[ -z $1 ]] && { echo "用法：./video.sh new <项目名>"; exit 1; }
    D=$ROOT/projects/$1
    [[ -e $D ]] && { echo "已存在：$D"; exit 1; }
    cp -R "$ROOT/templates/project" "$D"
    sed -i '' "s/__NAME__/$1/g" "$D/project.json"
    echo "已创建 $D"
    echo "下一步：编辑 project.json、narration.json、scenes.mjs，然后运行 ./video.sh all $1"
    ;;
  setup)
    command -v uv >/dev/null || { echo "需要 uv：brew install uv（或 curl -LsSf https://astral.sh/uv/install.sh | sh）"; exit 1; }
    step "Python 环境（uv sync）"; uv sync
    step "ffmpeg"; mkdir -p bin; cp "$($PY -c 'import imageio_ffmpeg;print(imageio_ffmpeg.get_ffmpeg_exe())')" bin/ffmpeg; chmod +x bin/ffmpeg; echo "bin/ffmpeg"
    step "Node 依赖（npm install）"; npm install --no-audit --no-fund
    step "语音模型"; $PY engine/voice.py --prefetch
    echo "\n安装完成。试试：./video.sh new 示例 && ./video.sh all 示例"
    ;;
  speakers)
    need_py; $PY engine/voice.py --list-speakers
    ;;
  synth)
    need_py; need_project "$1"; step "预合成配音（$NAME）"
    $PY engine/synth.py "$P"
    ;;
  text)
    need_project "$1"; step "画面文字缓存"
    node engine/textcache.mjs
    ;;
  preview)
    need_project "$1"; shift
    node engine/preview.mjs "$@"
    ;;
  scan)
    need_project "$1"; step "抽查崩溃帧"
    /usr/sbin/taskpolicy -c utility node engine/scan.mjs ${2:-6}
    ;;
  render)
    need_project "$1"; shift; step "渲染"
    # 以后台 QoS 运行：系统优先保证前台应用和 WindowServer，避免卡死
    /usr/sbin/taskpolicy -c utility node engine/render.mjs "$@"
    ;;
  dub)
    need_py; need_project "$1"; shift; step "配音"
    $PY engine/dub.py "$P" "$@"
    ;;
  check)
    need_project "$1"; step "成品检查"
    node engine/check.mjs
    ;;
  chapters)
    need_project "$1"; step "章节时间点"
    node engine/chapters.mjs
    ;;
  bench)
    need_project "$1"; step "并发配置测速"
    node engine/bench_cfg.mjs "${2:-1x2 2x2 4x2 6x1}"
    ;;
  all)
    need_project "$1"; t0=$SECONDS
    "$0" synth "$P" && "$0" text "$P" && "$0" scan "$P" && "$0" render "$P" && "$0" dub "$P" && "$0" check "$P" && "$0" chapters "$P"
    echo "\n全部完成，用时 $(( (SECONDS - t0) / 60 )) 分 $(( (SECONDS - t0) % 60 )) 秒 → $P/out/${NAME}_配音.mp4"
    ;;
  *)
    sed -n '2,20p' "$0" | sed 's/^# \{0,1\}//'
    ;;
esac
