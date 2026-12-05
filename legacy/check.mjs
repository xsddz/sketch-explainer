// check.mjs —— 成品检查：文件、时长、分辨率、音轨、完整解码、不当措辞
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { FF, OUT, BUILD, NAME, SETTINGS } from './config.mjs';

const TL = JSON.parse(fs.readFileSync(path.join(BUILD, 'timeline.json'), 'utf8'));
const silent = path.join(OUT, NAME + '.mp4'), srt = path.join(OUT, NAME + '.srt'), dubbed = path.join(OUT, NAME + '_配音.mp4');
let problems = 0;
const ok = m => console.log('✅ ' + m), bad = m => { problems++; console.log('❌ ' + m); }, warn = m => console.log('⚠️  ' + m);

for (const [f, n] of [[silent, '无声视频'], [srt, '字幕'], [dubbed, '配音成品']]) fs.existsSync(f) ? ok(`${n}：${path.relative(process.cwd(), f)}`) : bad(`缺少${n}：${f}`);

const target = fs.existsSync(dubbed) ? dubbed : fs.existsSync(silent) ? silent : null;
if (target) {
  const info = spawnSync(FF, ['-hide_banner', '-i', target], { encoding: 'utf8' }).stderr;
  const dm = /Duration: (\d+):(\d+):([\d.]+)/.exec(info);
  const dur = dm ? +dm[1] * 3600 + +dm[2] * 60 + +dm[3] : 0;
  const v = /Video: .*?(\d{3,4})x(\d{3,4}).*?([\d.]+) fps/.exec(info), a = /Audio: (\w+)/.exec(info);
  const fmt = s => `${Math.floor(s / 60)} 分 ${Math.round(s % 60)} 秒`;
  Math.abs(dur - TL.duration) < 2 ? ok(`时长 ${fmt(dur)}（时间轴 ${fmt(TL.duration)}）`) : bad(`时长 ${fmt(dur)} 与时间轴 ${fmt(TL.duration)} 不符`);
  v && v[1] === '1920' && v[2] === '1080' ? ok(`画面 ${v[1]}×${v[2]}，${v[3]} fps`) : bad('画面规格异常：' + (v ? v[0] : '无视频流'));
  if (target === dubbed) a ? ok(`音轨 ${a[1]}`) : bad('配音成品没有音轨');
  const dec = spawnSync(FF, ['-v', 'error', '-i', target, '-f', 'null', '-'], { encoding: 'utf8' });
  dec.status === 0 && !dec.stderr.trim() ? ok('完整解码无错误') : bad('解码出错：' + dec.stderr.slice(0, 300));
}

// 不当措辞：字幕 + 画面上的全部文字（textcache 里记录了所有出现过的文字）
const words = SETTINGS.bannedWords || [];
const texts = [];
if (fs.existsSync(srt)) texts.push(...fs.readFileSync(srt, 'utf8').split('\n').filter(l => l && !/^\d+$/.test(l) && !l.includes('-->')).map(s => ['字幕', s]));
const tc = path.join(BUILD, 'textcache.json');
if (fs.existsSync(tc)) texts.push(...Object.keys(JSON.parse(fs.readFileSync(tc, 'utf8'))).map(k => ['画面', k.split('|').slice(2).join('|')]));
const hits = texts.filter(([, s]) => words.some(w => s.includes(w)));
hits.length ? (warn(`发现 ${hits.length} 处可能不当的措辞（config.json 的 bannedWords）：`), hits.slice(0, 20).forEach(([k, s]) => console.log(`     [${k}] ${s}`))) : ok('未发现不当措辞');

console.log(problems ? `\n共 ${problems} 个问题` : '\n检查通过');
process.exit(problems ? 1 : 0);
