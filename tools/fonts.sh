#!/bin/sh
# Cuts Noto Sans down to the characters the game uses in Chinese, Japanese and Korean, into src/fonts. Run it after changing any of those words.
# Needs Python with fonttools and brotli, and a folder with sc.ttf, jp.ttf and kr.ttf: NotoSansSC/JP/KR[wght].ttf from github.com/google/fonts (ofl).
# Use: PYTHON=/path/to/python tools/fonts.sh <folder>
set -e; cd "$(dirname "$0")/.."; from="$1"; py="${PYTHON:-python3}"; [ -f "$from/sc.ttf" ] || { echo "give the folder with sc.ttf, jp.ttf and kr.ttf"; exit 1; }
node --input-type=module -e "import { writeFileSync as w } from 'node:fs'; import { WORDS, PLACES, LANGS } from './src/words.js'; import { wide } from './src/lang.js'; for (const k of ['zh', 'ja', 'ko']) w('src/fonts/' + k + '.txt', wide([WORDS[k], PLACES[k]]) + '\n'); w('src/fonts/names.txt', wide([LANGS.zh, LANGS.ja, LANGS.ko]) + '\n');"
cut() { "$py" -m fontTools.subset "$from/$1.ttf" --text-file="src/fonts/$2.txt" --output-file="$from/$2.cut.ttf" --layout-features='' --no-hinting; "$py" -m fontTools.varLib.instancer "$from/$2.cut.ttf" wght=700:900 -q -o "$from/$2.two.ttf"; "$py" -c "import sys; from fontTools.ttLib import TTFont; f = TTFont(sys.argv[1]); f.flavor = 'woff2'; f.save(sys.argv[2])" "$from/$2.two.ttf" "src/fonts/$2.woff2"; }
cut sc zh & cut jp ja & cut kr ko & cut kr names & wait; ls -l src/fonts
