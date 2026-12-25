#!/usr/bin/env python3
"""打出《启航》单页、双版本工程包。只用 Python 标准库，不访问网络。"""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED, ZIP_STORED
import argparse
import base64
import json
import re

ROOT = Path(__file__).resolve().parents[1]
GAME = ROOT / 'game'
ASSETS = GAME / 'sail/assets'
MARKER = 'const files = null; /* PACK_DATA */'
ICON = re.compile(r'sail/assets/seal\.svg(?:\?v=[\w.-]+)?')
STYLE = re.compile(r'<link rel="stylesheet" href="(sail/src/[\w.-]+\.css)(?:\?v=[\w.-]+)?">')
JS = re.compile(r'<script src="(sail/(?:src|book)/[\w.-]+\.js)(?:\?v=[\w.-]+)?"></script>')
ROOT_FILES = {'.gitignore', 'AGENTS.md', 'CODE_OF_CONDUCT.md', 'CONTRIBUTING.md',
              'LICENSE', 'LICENSE-CONTENT', 'README.md', 'CHANGELOG.md', 'tsconfig.json'}
SUBDIRS = {'.github', 'game', 'tools', 'docs'}
EXTS = set('.css .html .js .json .jsonl .cjs .mjs .md .mp3 .py .jpg .png .svg .ttf .txt .webp .yml'.split())
SKIP = {'node_modules', '__pycache__', 'test-route.html', 'test-screen.html', 'offline-test.html'}


def check(ok, why):
    if not ok:
        raise ValueError(why)


def encode(p):
    return base64.b64encode(p.read_bytes()).decode('ascii')


def media():
    for folder, pattern in [('prints', '*.webp'), ('audio', '*.mp3')]:
        for p in sorted((ASSETS / folder).glob(pattern)):
            check(not p.is_symlink() and re.fullmatch(r'[\w.-]+', p.name), '文件名异常 ' + p.name)
            yield p.relative_to(ASSETS).as_posix(), p


def html_pack(out):
    base = (GAME / 'index.html').read_text('utf-8')
    css = (GAME / 'sail/src/print.css').read_text('utf-8')
    check(not re.search(r'(?i)</style|@import|url\(\s*["\']?(?![#])', css), '请先处理样式外链')
    page, icons = ICON.subn('data:image/svg+xml;base64,' + encode(ASSETS / 'seal.svg'), base)
    page, styles = STYLE.subn(lambda _: '<style>\n' + css + '\n</style>', page)
    check(icons == styles == 1, '图标或样式引入有变')
    scripts = []

    def inline(match):
        key = match[1]
        scripts.append(key)
        script = (GAME / key).read_text('utf-8')
        if key == 'sail/src/assets.js':
            check(script.count(MARKER) == 1, '缺少嵌入标记')
            data = {name: encode(p) for name, p in media()}
            bundle = json.dumps(data, separators=(',', ':'))
            script = script.replace(MARKER, 'const files = ' + bundle + '; /* PACK_DATA */')
        check('</script' not in script.lower(), '脚本提前结束 ' + key)
        return '<script>\n' + script + '\n</script>'

    page = JS.sub(inline, page)
    check('sail/book/collection.js' in scripts and scripts[-1] == 'sail/src/app.js', '载入次序异常')
    check('<script src=' not in page and 'href="sail/' not in page, '页面仍依赖外部文件')
    notes = '\n\n'.join((ROOT / name).read_text('utf-8') for name in
                          ('LICENSE', 'LICENSE-CONTENT', 'tools/fonts/OFL.txt'))
    check('</script' not in notes.lower(), '许可文件内含标签')
    page = page.replace('</body>', '<script type="text/plain" id="licenses">\n' + notes + '\n</script>\n</body>')
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_bytes(page.encode('utf-8'))
    del page
    # 从写好的文件读回所有插图与声音，逐项比对。静态网页和单页共用同一资产表。
    packed = out.read_bytes().split(b'const files = ', 1)[1].split(b'; /* PACK_DATA */', 1)[0]
    data = json.loads(packed)
    check(set(data) == {key for key, _ in media()}, '素材索引不一致')
    for name, source in media():
        check(base64.b64decode(data[name], validate=True) == source.read_bytes(), '复制未通过 ' + name)
    print(f'单页已校对 {len(scripts)} 份脚本、{len(data)} 项图声，{out.stat().st_size:,} 字节')


def sources():
    for p in sorted(ROOT.rglob('*')):
        rel = p.relative_to(ROOT)
        if p.is_symlink() or not p.is_file() or SKIP.intersection(rel.parts):
            continue
        if rel.parts[0] in SUBDIRS:
            if p.suffix not in EXTS or any(part.startswith('.') and part != '.github' for part in rel.parts):
                continue
            if p.suffix == '.html' and rel.as_posix() not in {'game/index.html','game/classic.html','game/tests/index.html'}:
                continue
        elif rel.as_posix() not in ROOT_FILES:
            continue
        yield '临高启明·启航/' + rel.as_posix(), p


def project_pack(out):
    out.parent.mkdir(parents=True, exist_ok=True)
    files = list(sources())
    with ZipFile(out, 'w') as archive:
        for name, p in files:
            codec = ZIP_STORED if p.suffix in {'.mp3', '.webp', '.jpg', '.png'} else ZIP_DEFLATED
            archive.write(p, name, compress_type=codec)
    with ZipFile(out) as archive:
        check(archive.testzip() is None, '压缩包校验失败')
        check(archive.namelist() == [key for key, _ in files], '文件清单不符')
        for name, p in files:
            check(archive.read(name) == p.read_bytes(), '文件不符 ' + name)
    print(f'工程已校对 {len(files)} 个文件，{out.stat().st_size:,} 字节')


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--html', type=Path, help='离线版 HTML 路径')
    cli.add_argument('--zip', type=Path, help='工程归档 ZIP 路径')
    args = cli.parse_args()
    if not args.html and not args.zip:
        cli.error('请至少指定一个输出路径')
    for out, ext in ((args.html, '.html'), (args.zip, '.zip')):
        if out is None:
            continue
        if out.suffix.lower() != ext or any((ROOT / d) in out.resolve().parents for d in SUBDIRS):
            cli.error(f'请勿覆盖源码，选用 dist/ 或工程外的 {ext} 路径')
    if args.html:
        html_pack(args.html)
    if args.zip:
        project_pack(args.zip)


if __name__ == '__main__':
    main()
