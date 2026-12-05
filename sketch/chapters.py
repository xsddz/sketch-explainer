"""按场景标题生成章节时间点（视频平台的"章节"用），写入 <项目>/out/章节.txt。
场景标题来自 narration.json 每个场景的 "title"；title 为空的场景并入上一章。"""
import json

from .config import project


def main():
    p = project()
    tl = p.timeline
    narr = json.loads((p.dir / 'narration.json').read_text('utf-8'))
    titles = {s['id']: s.get('title', '') for s in narr['scenes']}
    mmss = lambda s: f'{int(max(0, round(s)) // 60):02d}:{int(max(0, round(s)) % 60):02d}'
    lines = [f"{mmss(s['start']) if i else '00:00'} {titles[s['id']]}" for i, s in enumerate(x for x in tl['scenes'] if titles.get(x['id']))]
    if not lines:
        print('narration.json 里的场景都没有 title，不生成章节')
        return
    (p.out / '章节.txt').write_text('\n'.join(lines) + '\n', 'utf-8')
    print('\n'.join(lines))


if __name__ == '__main__':
    main()
