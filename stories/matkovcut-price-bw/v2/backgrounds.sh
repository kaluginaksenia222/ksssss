#!/bin/bash
# v2: все три фона — размытый крупный план локонов и платья. Запуск из v2: bash backgrounds.sh <фото>
P="scale=1126:2000:flags=lanczos"
T="scale=2160:3840:flags=lanczos,hue=s=0,gblur=sigma=4:sigmaV=26,eq=gamma=.62:contrast=1.1"
ffmpeg -v error -y -i "$1" -vf "$P,crop=300:533:305:935,$T" img/bg1.png &
ffmpeg -v error -y -i "$1" -vf "$P,crop=330:587:340:1016,$T" img/bg2.png &
ffmpeg -v error -y -i "$1" -vf "$P,crop=292:519:395:1080,$T" img/bg3.png &
wait
