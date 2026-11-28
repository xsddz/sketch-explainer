// config.mjs —— 路径与项目配置（所有引擎脚本共用）
//   当前项目由环境变量 VIDEO_PROJECT 指定（./video.sh 会自动设置）
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const SETTINGS = JSON.parse(fs.readFileSync(path.join(ROOT, 'config.json'), 'utf8'));
export const FF = path.join(ROOT, 'bin', 'ffmpeg');
export const FPS = SETTINGS.fps || 24;

const P = process.env.VIDEO_PROJECT;
if (!P) throw new Error('未指定项目：请用 ./video.sh <命令> <项目名>，或设置环境变量 VIDEO_PROJECT');
export const PROJ = path.resolve(P);
if (!fs.existsSync(path.join(PROJ, 'project.json'))) throw new Error('不是有效的项目目录（缺少 project.json）：' + PROJ);
export const META = JSON.parse(fs.readFileSync(path.join(PROJ, 'project.json'), 'utf8'));
export const BUILD = path.join(PROJ, 'build');
export const OUT = path.join(PROJ, 'out');
export const PREVIEW = path.join(PROJ, 'preview');
export const NAME = META.output || path.basename(PROJ);
for (const d of [BUILD, OUT, PREVIEW]) fs.mkdirSync(d, { recursive: true });
