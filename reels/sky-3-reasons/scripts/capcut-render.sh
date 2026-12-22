#!/bin/bash
# Материалы проекта CapCut -> out/cap (титры с прозрачностью, переходы, голос)
set -e
cd "$(dirname "$0")/.."; O=out/cap; mkdir -p $O
B=/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell
A="--codec=prores --prores-profile=4444 --pixel-format=yuva444p10le --image-format=png --muted --browser-executable=$B"
npx remotion render CapTitles $O/t.mov $A --concurrency=2 > $O/t.log 2>&1 &
T=$!
( npx remotion render CapJoins $O/joins.mp4 --codec=h264 --crf=10 --image-format=png --muted --color-space=bt709 --browser-executable=$B --concurrency=1 > $O/j.log 2>&1
  npx remotion render CapFigures $O/f.mov $A --concurrency=2 > $O/f.log 2>&1 ) &
F=$!
ffmpeg -v error -y -i public/source.mp4 -vn -af "loudnorm=I=-15:TP=-1.5:LRA=11" -ar 48000 -c:a pcm_s16le $O/voice.wav
wait $T; wait $F
# титр «за головой»: из прозрачности титра вычитаем силуэт героини
ffmpeg -v error -y -i $O/t.mov -i $O/f.mov -filter_complex "[0:v]split[c][a0];[a0]alphaextract,format=gray10le[a];[1:v]alphaextract,format=gray10le,negate[m];[a][m]blend=all_mode=multiply[k];[c][k]alphamerge,format=yuva444p10le" -c:v prores_ks -profile:v 4444 -qscale:v 9 -vendor apl0 -color_primaries bt709 -color_trc bt709 -colorspace bt709 $O/titles.mov
ls -la $O
