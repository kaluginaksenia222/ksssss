#!/bin/bash
# Три слоя для CapCut на iPad: видео+голос, заголовки+звуки, мелкий текст+музыка -> renders/ipad_1222
cd "$(dirname "$0")/.."; O=out/ipad; R=renders/ipad_1222; mkdir -p $O $R
B=/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell
r() { npx remotion render Layer-$1 $O/$1.mp4 --codec=h264 --crf=10 --x264-preset=slow --image-format=png --muted --color-space=bt709 --browser-executable=$B --concurrency=$2 > $O/$1.log 2>&1; }
r video 2 & ( r big 2; r small 2 ) &
python3 - <<'P'
import json, subprocess
L = json.load(open('out/cap/layout.json')); inp = []; f = []
for i, x in enumerate(L['sounds']):
    inp += ['-i', f"public/sfx2/{x['file']}.wav"]; at = max(0, round(x['at'] * 30)) / 30
    f.append(f"[{i}:a]atrim=0:{x['dur'] or 2},aformat=sample_rates=48000:channel_layouts=stereo,volume={x['v'] * 1.9},adelay={at * 1000:.0f}:all=1[a{i}]")
n = len(f); f.append(''.join(f'[a{i}]' for i in range(n)) + f'amix=inputs={n}:normalize=0:duration=longest,apad,atrim=0:47.4667[o]')
subprocess.run(['ffmpeg', '-v', 'error', '-y', *inp, '-filter_complex', ';'.join(f), '-map', '[o]', 'out/ipad/sfx.wav'], check=True)
P
ffmpeg -v error -y -ss 0.5333 -i public/bg.m4a -t 47.4667 -af "volume=0.266,afade=t=in:d=0.27,afade=t=out:st=46.47:d=0.97" -ar 48000 $O/music.wav
wait
m() { ffmpeg -v error -y -i $O/$1.mp4 -i $2 -map 0:v -map 1:a -c:v copy -c:a aac -b:a 320k -ar 48000 -t 47.4667 -movflags +faststart "$R/$3"; }
m video out/cap/voice.wav 1_video_golos.mp4; m big $O/sfx.wav 2_zagolovki_zvuki.mp4; m small $O/music.wav 3_tekst_muzyka.mp4
ls -la $R
