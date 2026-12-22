#!/bin/bash
# Набор для CapCut на iPad, где всё правится: видео без текста с голосом, музыка, звуки -> renders/ipad_1222
# Шрифты и лист с титрами добавляет scripts/ipad-sheet.py
cd "$(dirname "$0")/.."; O=out/ipad; R=renders/ipad_1222; mkdir -p $O $R
B=/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell
npx remotion render Layer-clean $O/clean.mp4 --codec=h264 --crf=10 --x264-preset=slow --image-format=png --muted --color-space=bt709 --browser-executable=$B --concurrency=4 > $O/clean.log 2>&1 || exit 1
ffmpeg -v error -y -i $O/clean.mp4 -i out/cap/voice.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 320k -ar 48000 -t 47.4667 -movflags +faststart $R/1_video_i_golos.mp4
ffmpeg -v error -y -i $O/music.wav -c:a aac -b:a 320k $R/2_muzyka.m4a
ffmpeg -v error -y -i $O/sfx.wav -c:a aac -b:a 320k $R/3_zvuki.m4a
ls -la $R; ffprobe -v error -show_entries stream=codec_name,width,height,nb_frames -of csv $R/1_video_i_golos.mp4
