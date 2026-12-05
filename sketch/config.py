"""路径与项目配置。当前项目由环境变量 VIDEO_PROJECT 指定（./video.sh 会自动设置）。"""
import json
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SETTINGS = json.loads((ROOT / "config.json").read_text("utf-8"))
FF = str(ROOT / "bin" / "ffmpeg")
FPS = SETTINGS.get("fps", 24)
W, H = 1920, 1080


class Project:
    def __init__(self, path=None):
        p = path or os.environ.get("VIDEO_PROJECT")
        if not p:
            raise SystemExit("未指定项目：请用 ./video.sh <命令> <项目名>，或设置环境变量 VIDEO_PROJECT")
        self.dir = Path(p).resolve()
        if not (self.dir / "project.json").exists():
            raise SystemExit(f"不是有效的项目目录（缺少 project.json）：{self.dir}")
        self.meta = json.loads((self.dir / "project.json").read_text("utf-8"))
        self.build, self.out, self.preview = self.dir / "build", self.dir / "out", self.dir / "preview"
        for d in (self.build, self.out, self.preview):
            d.mkdir(exist_ok=True)
        self.name = self.meta.get("output") or self.dir.name
        self.style = self.meta.get("style", {})

    @property
    def timeline(self):
        f = self.build / "timeline.json"
        if not f.exists():
            raise SystemExit(f"还没有时间轴：先运行 ./video.sh synth {self.dir.name}")
        return json.loads(f.read_text("utf-8"))


_P = None


def project(path=None):
    global _P
    if _P is None or path:
        _P = Project(path)
    return _P
