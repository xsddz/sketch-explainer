"""本地语音合成：Qwen3-TTS（MLX，Apple Silicon 本地运行，不需要 API 密钥）。

移植自 hn-dub，只保留本项目需要的部分：预设音色 / 声音设计、读音规整、逐句缓存。
缓存键与 hn-dub 完全一致：本地缓存里没有、但 hn-dub 的旧缓存（~/.cache/hn-dub/clips）里有的句子，会自动继承过来，不必重新合成。

  python engine/voice.py --prefetch        预先下载模型
  python engine/voice.py --list-speakers   列出可用音色
"""
from __future__ import annotations

import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from dataclasses import dataclass, fields, replace
from pathlib import Path

import numpy as np
import soundfile as sf

ROOT = Path(__file__).resolve().parent.parent
SETTINGS = json.loads((ROOT / "config.json").read_text("utf-8"))
TTS = SETTINGS.get("tts", {})
FF = str(ROOT / "bin" / "ffmpeg")
SR = 24000
CACHE = ROOT / ".cache" / "voice"
LEGACY_CACHE = Path.home() / ".cache" / "hn-dub" / "clips"

SPEAKERS = {
    "Uncle_Fu": "中文 · 成熟男声，低沉稳重（默认，适合讲解）",
    "Vivian":   "中文 · 年轻女声，明亮",
    "Serena":   "中文 · 温柔女声",
    "Dylan":    "中文 · 北京口音男声",
    "Eric":     "中文 · 四川口音男声",
    "Ryan":     "英文 · 男声",
    "Aiden":    "英文 · 男声",
}
DEFAULT_INSTRUCT = "自然、清晰地朗读。"   # 中性默认值；每个项目应在 voices.json 里按内容写自己的语气
DEFAULT_ROLE = "旁白"   # voices.json 里没列出的角色、没有 [角色] 标签的句子，都用这个角色的配置


def auto_model_size() -> str:
    try:
        mem = os.sysconf("SC_PAGE_SIZE") * os.sysconf("SC_PHYS_PAGES")
    except (ValueError, OSError, AttributeError):
        return "1.7B"
    return "1.7B" if mem >= 15.5 * 2**30 else "0.6B"


def model_size() -> str:
    m = TTS.get("model", "auto")
    return auto_model_size() if m == "auto" else m


def qwen_repo(size: str, quant: str, variant: str = "CustomVoice") -> str:
    return f"mlx-community/Qwen3-TTS-12Hz-{size}-{variant}-{quant}"


# ---------------------------------------------------------------- 声音配置
@dataclass(frozen=True)
class VoiceSpec:
    speaker: str = "Uncle_Fu"          # 预设音色（CustomVoice 模型）
    instruct: str = DEFAULT_INSTRUCT   # 语气指令
    design: str | None = None          # 设了就用 VoiceDesign 模型：一句话描述声音


class Voices:
    """角色名 → VoiceSpec。voices.json 示例：
    {"旁白": {"speaker": "Uncle_Fu", "instruct": "……"}, "角色A": {"speaker": "Vivian"}, "角色B": {"design": "一句话描述声音"}}
    配音稿里一句话以 [角色] 开头时用该角色的声音（字幕不显示标签）。"""

    def __init__(self, roles: dict[str, VoiceSpec]):
        self.roles = roles

    @classmethod
    def load(cls, path: Path) -> "Voices":
        raw = json.loads(Path(path).read_text("utf-8")) if Path(path).exists() else {}
        allowed = {f.name for f in fields(VoiceSpec)}
        roles = {}
        for name, cfg in raw.get("roles", raw).items():
            if name.startswith("_"):
                continue
            bad = set(cfg) - allowed
            if bad:
                sys.exit(f"voices.json 里「{name}」有不认识的字段：{', '.join(sorted(bad))}（可用：{', '.join(sorted(allowed))}）")
            spec = replace(VoiceSpec(), **cfg)
            if not spec.design and spec.speaker not in SPEAKERS:
                sys.exit(f"voices.json 里「{name}」的 speaker「{spec.speaker}」不可用，可选：{', '.join(SPEAKERS)}")
            roles[name] = spec
        return cls(roles)

    def for_role(self, role: str | None) -> VoiceSpec:
        if role and role in self.roles:
            return self.roles[role]
        return self.roles.get(DEFAULT_ROLE, VoiceSpec())


# ---------------------------------------------------------------- 文本
_ROLE = re.compile(r"^\s*[\[【]\s*([^\]】]{1,20}?)\s*[\]】]\s*")
_CN_DIGIT = "零一二三四五六七八九"


def split_role(text: str) -> tuple[str | None, str]:
    """'[角色A] 你好。' → ('角色A', '你好。')"""
    m = _ROLE.match(text)
    return (m.group(1), text[m.end():].strip()) if m else (None, text)


def normalize(text: str, lexicon: dict[str, str] | None = None) -> str:
    """改写成更好念的文字（只影响读音，不改字幕）。规则与 hn-dub 一致，保证缓存可复用。"""
    t = text
    for k, v in (lexicon or {}).items():
        t = t.replace(k, v)
    t = re.sub(r"(\d),(\d{3})", r"\1\2", t)
    t = re.sub(r"(\d+)/(\d+)", lambda m: f"{m.group(2)}分之{m.group(1)}", t)
    t = re.sub(r"#(\d+)", r"第\1条", t)
    t = re.sub(r"\s*=\s*", "等于", t)
    t = re.sub(r"(\d+(?:\.\d+)?)%", r"百分之\1", t)
    t = re.sub(r"(1\d{3}|20\d{2})\s*年", lambda m: "".join(_CN_DIGIT[int(c)] for c in m.group(1)) + "年", t)
    t = t.replace("——", ",").replace("“", "").replace("”", "")
    return re.sub(r"\s+", " ", t).strip()


# ---------------------------------------------------------------- 合成
class Synth:
    """模型按需加载，同一时间只留一个在内存里。"""

    def __init__(self, size: str | None = None, quant: str | None = None):
        self.size, self.quant = size or model_size(), quant or TTS.get("quant", "8bit")
        self._repo = None
        self._model = None

    def cache_key(self, spec: VoiceSpec) -> str:
        if spec.design:
            return f"qwen|{qwen_repo(self.size, self.quant, 'VoiceDesign')}|design|{spec.design}"
        return f"qwen|{qwen_repo(self.size, self.quant)}|{spec.speaker}|{spec.instruct}"

    def _load(self, variant: str):
        repo = qwen_repo(self.size, self.quant, variant)
        if self._repo == repo:
            return self._model
        from mlx_audio.tts.utils import load_model
        if self._model is not None:
            import gc
            self._model = None
            gc.collect()
        print(f"加载模型 {repo}（首次会下载，约 2–4 GB）…", flush=True)
        self._model, self._repo = load_model(repo), repo
        return self._model

    def synth(self, spec: VoiceSpec, text: str, out_wav: Path) -> None:
        if spec.design:
            results = list(self._load("VoiceDesign").generate_voice_design(text=text, language="Chinese", instruct=spec.design))
        else:
            results = list(self._load("CustomVoice").generate_custom_voice(text=text, speaker=spec.speaker, language="Chinese", instruct=spec.instruct))
        audio = np.concatenate([np.asarray(r.audio, dtype=np.float32).reshape(-1) for r in results])
        tmp = out_wav.with_suffix(".tmp.wav")
        sf.write(tmp, audio, getattr(results[0], "sample_rate", SR))
        tmp.replace(out_wav)   # 写完再改名，中途中断不会留下坏缓存


def clip_name(synth: Synth, spec: VoiceSpec, spoken: str) -> str:
    return hashlib.md5(f"{synth.cache_key(spec)}|{spoken}".encode()).hexdigest()[:16] + ".wav"


def generate(lines: list[str], voices: Voices, synth: Synth, lexicon: dict | None = None) -> list[Path]:
    """确保每句都有语音文件（先查本地缓存，再查 hn-dub 旧缓存，都没有才合成），返回路径列表。"""
    CACHE.mkdir(parents=True, exist_ok=True)
    paths, todo, inherited = [], [], 0
    for n, line in enumerate(lines):
        role, text = split_role(line)
        spec = voices.for_role(role)
        spoken = normalize(text, lexicon)
        p = CACHE / clip_name(synth, spec, spoken)
        if not p.exists() and (LEGACY_CACHE / p.name).exists():
            shutil.copy2(LEGACY_CACHE / p.name, p)
            inherited += 1
        paths.append(p)
        if not p.exists():
            todo.append((bool(spec.design), n, spec, spoken, p))
    if inherited:
        print(f"  从 hn-dub 旧缓存继承 {inherited} 句")
    todo.sort(key=lambda x: (x[0], x[1]))   # 先预设音色、后声音设计，减少模型切换
    for i, (_, n, spec, spoken, p) in enumerate(todo, 1):
        if p.exists():
            continue
        print(f"  [{i}/{len(todo)}] {lines[n][:28]}", flush=True)
        synth.synth(spec, spoken, p)
    return paths


def load(path: Path) -> np.ndarray:
    a, sr = sf.read(str(path), dtype="float32", always_2d=True)
    a = a.mean(axis=1)
    if sr != SR:
        with tempfile.TemporaryDirectory() as d:
            out = os.path.join(d, "r.wav")
            subprocess.run([FF, "-y", "-loglevel", "error", "-i", str(path), "-ar", str(SR), "-ac", "1", out], check=True)
            a, _ = sf.read(out, dtype="float32")
    return a


def trim(a: np.ndarray, thr: float = 0.008) -> np.ndarray:
    """去掉首尾静音（前留 30ms、后留 80ms）。"""
    idx = np.where(np.abs(a) > thr)[0]
    if len(idx) == 0:
        return a
    return a[max(0, idx[0] - int(0.03 * SR)): min(len(a), idx[-1] + int(0.08 * SR))]


if __name__ == "__main__":
    if "--list-speakers" in sys.argv:
        for k, v in SPEAKERS.items():
            print(f"  {k:10s} {v}")
        print('也可以在 voices.json 里写 "design": "一句话描述声音"（VoiceDesign 模型）')
    elif "--prefetch" in sys.argv:
        from huggingface_hub import snapshot_download
        repo = qwen_repo(model_size(), TTS.get("quant", "8bit"))
        print(f"下载 {repo} …")
        snapshot_download(repo)
        print("✓ 模型已就绪")
    else:
        print(__doc__)
