// chapters.mjs —— 按场景标题生成章节时间点（视频平台的"章节"用），写入 <项目>/out/章节.txt
//   场景标题来自 narration.json 每个场景的 "title"；title 为空的场景并入上一章
import fs from 'node:fs';
import path from 'node:path';
import { PROJ, BUILD, OUT } from './config.mjs';

const TL = JSON.parse(fs.readFileSync(path.join(BUILD, 'timeline.json'), 'utf8'));
const N = JSON.parse(fs.readFileSync(path.join(PROJ, 'narration.json'), 'utf8'));
const titles = Object.fromEntries(N.scenes.map(s => [s.id, s.title || '']));
const mmss = s => { s = Math.max(0, Math.round(s)); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
const lines = TL.scenes.filter(s => titles[s.id]).map((s, i) => `${i ? mmss(s.start) : '00:00'} ${titles[s.id]}`);
if (!lines.length) { console.log('narration.json 里的场景都没有 title，无法生成章节'); process.exit(0); }
fs.writeFileSync(path.join(OUT, '章节.txt'), lines.join('\n') + '\n');
console.log(lines.join('\n'));
