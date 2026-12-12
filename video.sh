#!/bin/zsh
# video.sh —— 手绘风视频流水线入口
#
#   ./video.sh setup                         首次安装：Python 环境、ffmpeg、语音模型
#   ./video.sh new <项目名>                  从模板新建项目 projects/<项目名>
#   ./video.sh synth <项目>                  预合成配音、排时间轴（改了 narration.json / voices.json 后运行）
#   ./video.sh listen <项目>                 只出纯配音听稿 → out/<输出名>_听稿.wav（画画面之前先听）
#   ./video.sh preview <项目> scene <id> [n] 抽帧预览某个场景 → <项目>/preview/<id>.jpg（加 --full 另存原图）
#   ./video.sh preview <项目> t <秒> ...     抽指定时间点
#   ./video.sh render <项目> [t0 t1]         渲染无声视频 + 字幕（带 t0 t1 只渲染片段；中断后再运行会接着渲染）
#   ./video.sh dub <项目> [--bgm 文件]       配音并混入背景音乐和音效 → out/<输出名>_配音.mp4
#   ./video.sh check <项目>                  检查成品（时长、规格、解码、不当措辞）
#   ./video.sh chapters <项目>               生成章节时间点 → out/章节.txt
#   ./video.sh all <项目>                    synth → render → dub → check → chapters
#   ./video.sh speakers                      列出可用音色
#   ./video.sh sounds                        生成全部内置音效和背景音乐的试听文件 → 试听/
#
# <项目> 可以是 projects/ 下的名字，也可以是项目目录路径。
# 渲染相关环境变量：PROFILE=balanced（默认）|quiet|fast，JOBS=N，FF_THREADS=N
# 早期项目（scenes.mjs）自动使用 legacy/ 里的旧引擎，另有 text、scan 两个命令。
set -e
ROOT=${0:A:h}
cd "$ROOT"
cmd=${1:-help}; [[ $# -gt 0 ]] && shift

PY=$ROOT/.venv/bin/python
json() { /usr/bin/python3 -c "import json,sys;v=json.load(open(sys.argv[1]));[v:=v.get(k,'') if isinstance(v,dict) else '' for k in sys.argv[2].split('.')];print(v or '')" "$1" "$2"; }
need_py() { [[ -x $PY ]] || { echo "还没有 Python 环境：先运行 ./video.sh setup"; exit 1; }; }

resolve() {
  local p=$1
  [[ -z $p ]] && { echo "缺少项目名。现有项目：$(ls "$ROOT/projects" 2>/dev/null | tr '\n' ' ')" >&2; exit 1; }
  if [[ -f $p/project.json ]]; then echo ${p:A}
  elif [[ -f $ROOT/projects/$p/project.json ]]; then echo $ROOT/projects/$p
  else echo "找不到项目：$p（现有：$(ls "$ROOT/projects" 2>/dev/null | tr '\n' ' ')）" >&2; exit 1; fi
}
need_project() {
  P=$(resolve "$1"); export VIDEO_PROJECT=$P
  NAME=$(json "$P/project.json" output); NAME=${NAME:-${P:t}}
  if [[ -f $P/scenes.py ]]; then KIND=new; elif [[ -f $P/scenes.mjs ]]; then KIND=legacy; else echo "项目里没有 scenes.py：$P"; exit 1; fi
}
step() { print -P "\n%F{blue}▶ $1%f"; }
legacy_only() { [[ $KIND == legacy ]] || { echo "新引擎不需要这一步"; exit 0; }; }

case $cmd in
  new)
    [[ -z $1 ]] && { echo "用法：./video.sh new <项目名>"; exit 1; }
    D=$ROOT/projects/$1
    [[ -e $D ]] && { echo "已存在：$D"; exit 1; }
    mkdir -p "$ROOT/projects"; cp -R "$ROOT/templates/project" "$D"
    sed -i '' "s/__NAME__/$1/g" "$D/project.json"
    echo "已创建 $D"
    echo "下一步：写 script.md 和 narration.json → ./video.sh synth $1 → ./video.sh listen $1 → 写 scenes.py → ./video.sh preview / render / dub"
    ;;
  setup)
    command -v uv >/dev/null || { echo "需要 uv：brew install uv（或 curl -LsSf https://astral.sh/uv/install.sh | sh）"; exit 1; }
    step "Python 环境（uv sync）"; uv sync
    step "ffmpeg"; mkdir -p bin; cp "$($PY -c 'import imageio_ffmpeg;print(imageio_ffmpeg.get_ffmpeg_exe())')" bin/ffmpeg; chmod +x bin/ffmpeg; echo "bin/ffmpeg"
    if command -v npm >/dev/null; then step "旧引擎依赖（npm install，只有重新渲染早期项目时才需要）"; npm install --no-audit --no-fund || true; fi
    step "语音模型"; $PY -m sketch.voice --prefetch
    echo "\n安装完成。试试：./video.sh new 示例"
    ;;
  speakers)
    need_py; $PY -m sketch.voice --list-speakers
    ;;
  sounds)
    need_py; $PY -m sketch.audition "${1:-$ROOT/试听}"
    ;;
  synth)
    need_py; need_project "$1"; step "预合成配音（$NAME）"
    $PY -m sketch.synth "$P"
    ;;
  text)
    need_project "$1"; legacy_only; step "画面文字缓存（旧引擎）"
    node legacy/textcache.mjs
    ;;
  scan)
    need_project "$1"; legacy_only; step "抽查崩溃帧（旧引擎）"
    /usr/sbin/taskpolicy -c utility node legacy/scan.mjs ${2:-6}
    ;;
  preview)
    need_project "$1"; shift
    if [[ $KIND == new ]]; then need_py; $PY -m sketch.preview "$@"; else node legacy/preview.mjs "$@"; fi
    ;;
  render)
    need_project "$1"; shift; step "渲染"
    # 以后台 QoS 运行：系统优先保证前台应用和 WindowServer，避免卡死
    if [[ $KIND == new ]]; then need_py; /usr/sbin/taskpolicy -c utility $PY -m sketch.render "$@"
    else /usr/sbin/taskpolicy -c utility node legacy/render.mjs "$@"; fi
    ;;
  dub)
    need_py; need_project "$1"; shift; step "配音与混音"
    $PY -m sketch.dub "$P" "$@"
    ;;
  listen)
    need_py; need_project "$1"; step "听稿（纯配音）"
    $PY -m sketch.dub "$P" --listen
    ;;
  check)
    need_py; need_project "$1"; step "成品检查"
    $PY -m sketch.check
    ;;
  chapters)
    need_py; need_project "$1"; step "章节时间点"
    $PY -m sketch.chapters
    ;;
  bench)
    need_project "$1"; legacy_only; step "并发配置测速（旧引擎）"
    node legacy/bench_cfg.mjs "${2:-1x2 2x2 4x2 6x1}"
    ;;
  all)
    need_project "$1"; t0=$SECONDS
    if [[ $KIND == new ]]; then
      "$0" synth "$P" && "$0" render "$P" && "$0" dub "$P" && "$0" check "$P" && "$0" chapters "$P"
    else
      "$0" synth "$P" && "$0" text "$P" && "$0" scan "$P" && "$0" render "$P" && "$0" dub "$P" && "$0" check "$P" && "$0" chapters "$P"
    fi
    echo "\n全部完成，用时 $(( (SECONDS - t0) / 60 )) 分 $(( (SECONDS - t0) % 60 )) 秒 → $P/out/${NAME}_配音.mp4"
    ;;
  *)
    sed -n '2,20p' "$0" | sed 's/^# \{0,1\}//'
    ;;
esac
