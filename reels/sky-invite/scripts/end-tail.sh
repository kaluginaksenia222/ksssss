#!/bin/bash
# Продолжение последнего плана (кадры 1214–1386): тот же ход камеры, плавно до остановки → public/end2.mp4
set -e; cd "$(dirname "$0")/.."; T=${1:-/tmp}
[ -f $T/i.mp4 ] || ffmpeg -v error -y -ss 39.2 -i src-media/source.mov -an -vf "minterpolate=fps=200:mi_mode=mci:mc_mode=aobmc:vsbmc=1,format=yuv420p" -c:v libx264 -preset ultrafast -crf 6 $T/i.mp4
S=$(python3 -c "
o=[]
for n in range(172):
    u=min(1,n/30/1.6); m=.58*1.6     # камера чуть ускоряется и мягко встаёт за 1,6 с
    s=m*(u**3-2*u**2+u)+1.187*(3*u**2-2*u**3)
    o.append(min(248,round((39.283+s-39.2)*200)))
print(' '.join(map(str,o)))")
python3 - $T/i.mp4 $S <<'P' | ffmpeg -v error -y -f rawvideo -pix_fmt yuv420p -s 1080x1920 -r 30 -i - -c:v libx264 -preset veryfast -crf 8 -g 15 -color_primaries bt709 -color_trc bt709 -colorspace bt709 public/end2.mp4
import sys,subprocess as sp
n=1080*1920*3//2; r=sp.Popen(["ffmpeg","-v","error","-i",sys.argv[1],"-f","rawvideo","-pix_fmt","yuv420p","-"],stdout=sp.PIPE)
i=-1
for k in map(int,sys.argv[2:]):
    while i<k: b=r.stdout.read(n); i+=1
    sys.stdout.buffer.write(b)
r.kill()
P
