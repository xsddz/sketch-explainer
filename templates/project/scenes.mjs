// scenes.mjs —— 这一期的画面
//
// 动手之前：先在 script.md 写好导演阐述，并读 .agents/skills/sketch-video/style.md 和 engine.md。
// 不要参考其他项目的场景代码；这一期的画面从这一期的内容里长出来。
//
// 每个场景 = { pos?, panels?, cams?, draw }，键名必须和 narration.json 里的场景 id 一致。
// 时间：T(i, off) 第 i 句开始；E(i, off) 第 i 句结束；B(k, off) 第 k 个无对白节拍开始；S / Z 场景起止。
import { C } from '#engine/lib.mjs';

const opening = {
  draw(c, e) {
    const { T } = e;
    c.text('从这里开始', 960, 540, { at: T(0, .2), size: 72, anchor: 'middle', color: C.ink });
  },
};

export const SCENES = { opening };
