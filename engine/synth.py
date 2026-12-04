"""预合成：把每句旁白先生成出来，测出真实时长，再据此排出时间轴 <项目>/build/timeline.json。
画面按这个时间轴绘制，所以配音和画面天然对齐；之后 dub 直接复用同一份缓存。

  ./video.sh synth <项目>

时间参数可在 project.json 的 "timing" 里覆盖：lead / sceneGap / tail / pauseComma / pauseStop
cues 里除了字符串，还可以写：
  {"beat": 2.5}                    不说话的节拍（不占句子序号，画面里用 B(k) 取第 k 个节拍的开始时间）
  {"text": "……", "pause": 1.2}     指定这句话之后停多久
读音修正可在 project.json 的 "lexicon" 里写，如 {"GRH": "广义黎曼猜想"}（只影响读音，不改字幕）
"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from voice import SR, Synth, Voices, generate, load, split_role, trim  # noqa: E402

PROJ = Path(sys.argv[1]).resolve()
meta = json.loads((PROJ / "project.json").read_text("utf-8"))
data = json.loads((PROJ / "narration.json").read_text("utf-8"))
tm = meta.get("timing", {})

def line_of(c):
    return c if isinstance(c, str) else c.get("text")


lines = [line_of(c) for s in data["scenes"] for c in s["cues"] if line_of(c)]
paths = generate(lines, Voices.load(PROJ / "voices.json"), Synth(), meta.get("lexicon"))
durs = [len(trim(load(p))) / SR for p in paths]

# ---- 排时间轴 ----
LEAD = tm.get("lead", 1.6)            # 片头先画一会儿再开口
SCENE_GAP = tm.get("sceneGap", 1.5)   # 换场：镜头移动的时间
TAIL = tm.get("tail", 4.0)            # 片尾留白
P_COMMA = tm.get("pauseComma", 0.28)  # 以逗号、冒号、分号结尾的句子后的停顿
P_STOP = tm.get("pauseStop", 0.5)     # 其他句子后的停顿
t = LEAD
scenes, k = [], 0
for si, s in enumerate(data["scenes"]):
    if si:
        t += SCENE_GAP
    start = t - (LEAD if si == 0 else SCENE_GAP * 0.6)
    timed, beats = [], []
    for item in s["cues"]:
        if isinstance(item, dict) and "beat" in item:
            beats.append({"start": round(t, 3), "end": round(t + item["beat"], 3)})
            t += item["beat"]
            continue
        role, text = split_role(line_of(item))
        d = durs[k]
        cue = {"text": text, "start": round(t, 3), "end": round(t + d, 3)}
        if role:
            cue["role"] = role
        timed.append(cue)
        pause = item.get("pause") if isinstance(item, dict) else None
        t += d + (pause if pause is not None else P_COMMA if text.endswith(("，", "：", "；")) else P_STOP)
        k += 1
    sc = {"id": s["id"], "title": s.get("title", ""), "start": round(start, 3), "end": round(t, 3), "cues": timed}
    if beats:
        sc["beats"] = beats
    scenes.append(sc)
total = t + TAIL
(PROJ / "build").mkdir(exist_ok=True)
(PROJ / "build" / "timeline.json").write_text(json.dumps({"duration": round(total, 3), "scenes": scenes}, ensure_ascii=False, indent=1), "utf-8")
print(f"{len(lines)} 句，总时长 {total/60:.1f} 分钟 → {PROJ.name}/build/timeline.json")
