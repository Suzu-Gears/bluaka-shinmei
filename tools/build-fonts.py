# 画面の日本語のフォントを用意する。
#
# npm の aomaru に入っている Aomaru JP を、2 種類に分けて使う。
#   1. core   かな・英数・記号と、画面の文言と、生徒・品物の名前に使う漢字。最初に読む。
#   2. blocks 全部の字を、Unicode の順に 512 字分ずつ区切ったもの (aomaru に入っているまま)。
#             core に無い字が画面に出たときだけ、その区切りを読む。core と重なる字も入っている。
#             core を作り直しても中身が変わらないので、端末は取り直さずに済む。
# 英数字は同じ aomaru の Aomaru Medium が受け持つ (src/App.css)。
#
# blocks が全部の字を持つので、生徒の名前などを足した後にこれを動かし忘れても、表示は欠けない。
# アプリの更新の先読みには core だけを入れる (pwa-app-update.config.ts)。
#
# 実行 (画面の文言や、生徒・品物の一覧を変えたら。aomaru の版を上げたときも):
#   pip install fonttools brotli
#   python tools/build-fonts.py

import hashlib
import json
import re
import shutil
import sys
from pathlib import Path

from fontTools import subset

ROOT = Path(__file__).resolve().parent.parent
AOMARU = ROOT / 'node_modules/aomaru'
CORE_DIR = ROOT / 'src/styles'
BLOCKS_DIR = ROOT / 'public/fonts'
BLOCK = 512
FAMILY = 'Aomaru JP'

# 日本語の画面にいつ出てもおかしくない字。漢字は使っているものだけを足す
BASIC = [
    (0x0020, 0x00FF),  # 英数字と記号
    (0x2010, 0x203B),  # ダッシュ、引用符、…、※
    (0x2190, 0x2193),  # 矢印
    (0x25A0, 0x266F),  # ■●★♪
    (0x3000, 0x30FF),  # 句読点、括弧、かな
    (0xFF01, 0xFF9F),  # 全角の英数字、半角カナ
]

def strings_in(node) -> str:
    if isinstance(node, str):
        return node
    if isinstance(node, dict):
        # 生徒の名前などは、値だけでなくキーにも入る
        node = [*node.keys(), *node.values()]
    if isinstance(node, list):
        return ''.join(strings_in(item) for item in node)
    return ''


# 更新の案内の文言は、アプリの外のパッケージにある
MESSAGES = ROOT / 'node_modules/pwa-app-update/dist/messages.js'


def used_chars(folders: list[Path]) -> set[int]:
    text = (ROOT / 'index.html').read_text(encoding='utf-8')
    paths = [path for folder in folders for path in sorted(folder.rglob('*'))]
    for path in [MESSAGES, *paths]:
        if path.suffix == '.json':
            text += strings_in(json.loads(path.read_text(encoding='utf-8')))
        elif path.suffix in {'.js', '.ts', '.tsx'} and '.test.' not in path.name:
            source = path.read_text(encoding='utf-8')
            # コメントの漢字は画面に出ない
            source = re.sub(r'/\*.*?\*/', '', source, flags=re.S)
            source = re.sub(r'(?m)(^|\s)//.*$', '', source)
            text += source
    return {ord(char) for char in text}


def unicode_range(codes: set[int]) -> str:
    ranges: list[list[int]] = []
    for code in sorted(codes):
        if ranges and code == ranges[-1][1] + 1:
            ranges[-1][1] = code
        else:
            ranges.append([code, code])
    return ', '.join(
        f'U+{a:X}' if a == b else f'U+{a:X}-{b:X}' for a, b in ranges
    )


def font_face(url: str, codes: set[int]) -> str:
    return (
        '@font-face {\n'
        f"  font-family: '{FAMILY}';\n"
        '  font-display: swap;\n'
        f"  src: url('{url}') format('woff2');\n"
        f'  unicode-range: {unicode_range(codes)};\n'
        '}\n'
    )


def main() -> None:
    options = subset.Options(flavor='woff2', name_IDs=['*'])
    # 作り直した時刻を入れない。入れると、字が同じでもファイルが変わる
    options.recalc_timestamp = False
    font = subset.load_font(str(AOMARU / 'fonts/AomaruJP-Regular.ttf'), options)
    known = set(font.getBestCmap())
    used = used_chars([ROOT / 'src', *map(Path, sys.argv[1:])])
    basic = {code for first, last in BASIC for code in range(first, last + 1)}
    core = (basic | used) & known
    missing = sorted(code for code in used - known if code > 0x7F)
    print('Aomaru JP に無く、コードの中にある字:', ' '.join(f'{chr(c)}(U+{c:04X})' for c in missing))

    shutil.rmtree(BLOCKS_DIR, ignore_errors=True)
    BLOCKS_DIR.mkdir(parents=True)
    shutil.copy(AOMARU / 'LICENSE', BLOCKS_DIR / 'LICENSE-Aomaru.txt')
    shutil.copy(AOMARU / 'LICENSE-AomaruJP.txt', BLOCKS_DIR)
    shutil.copy(AOMARU / 'MANIFEST-Aomaru.txt', BLOCKS_DIR)

    css = [
        '/* tools/build-fonts.py が作る。手で直さない。 */\n',
        '/* 全部の字。core に無い字が出たときだけ読む */\n',
    ]
    total = 0
    for path in sorted((AOMARU / 'fonts/jp').glob('*.woff2')):
        start = path.stem.rpartition('-')[2]
        data = path.read_bytes()
        total += len(data)
        # 端末は一度保存したものを取り直さないので、中身が変われば名前も変える
        file = f'aomaru-jp-{start}-{hashlib.sha256(data).hexdigest()[:8]}.woff2'
        (BLOCKS_DIR / file).write_bytes(data)
        # 範囲は広く取る。画面で使うのにフォントに無い字だけは、読みに行かないように除く
        first = int(start, 16)
        css.append(font_face(f'/fonts/{file}', set(range(first, first + BLOCK)) - (used - known)))
    print(f'blocks: {len(css) - 2} 個, 計 {total:,} bytes')

    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=core)
    subsetter.subset(font)
    core_file = CORE_DIR / 'aomaru-jp-core.woff2'
    subset.save_font(font, str(core_file), options)
    print(f'core: {len(core)} 字, {core_file.stat().st_size:,} bytes')

    # 範囲が重なる字は、後に書いた方が使われる。core を必ず最後に置く
    css.append('/* 最初に読む分 */\n')
    css.append(font_face(f'./{core_file.name}', core))
    (CORE_DIR / 'fonts.css').write_text('\n'.join(css), encoding='utf-8')


if __name__ == '__main__':
    main()
