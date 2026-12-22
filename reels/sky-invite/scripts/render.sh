#!/bin/bash
# Рендер в максимальном качестве: bash scripts/render.sh <имя версии>
cd "$(dirname "$0")/.."; V=$1
npx remotion render SkyInvite out/$V.mp4 --browser-executable=/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell --image-format=png --crf=10 --x264-preset=slow --audio-codec=aac --audio-bitrate=320k --concurrency=4 --color-space=bt709 > out/$V.log 2>&1 || { tail -20 out/$V.log; exit 1; }
F=renders/sky-invite_$V.mp4
ffmpeg -v error -y -i out/$V.mp4 -c:v copy -af "loudnorm=I=-14:TP=-1.5:LRA=11" -ar 48000 -c:a aac -b:a 320k -movflags +faststart $F
ffmpeg -hide_banner -nostats -i $F -vn -af ebur128=peak=true:framelog=quiet -f null - 2>&1 | grep -E ' I:|Peak:'
ffprobe -v error -count_packets -show_entries stream=width,height,nb_read_packets -of csv $F; ls -l $F
