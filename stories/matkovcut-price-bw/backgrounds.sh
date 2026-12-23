#!/bin/bash
# Три крупных ч/б кадра из одного фото (координаты для 1126×2000). bash backgrounds.sh <фото>
P="scale=1126:2000:flags=lanczos"
T="scale=2160:3840:flags=lanczos,hue=s=0"
ffmpeg -v error -y -i "$1" -vf "$P,crop=500:889:290:640,$T,eq=gamma=.66:contrast=1.12" img/bg1.png &
ffmpeg -v error -y -i "$1" -vf "$P,crop=330:587:340:1016,$T,gblur=sigma=4:sigmaV=26,eq=gamma=.62:contrast=1.1" img/bg2.png &
ffmpeg -v error -y -i "$1" -vf "$P,crop=453:805:285:800,$T,eq=gamma=.60:contrast=1.12" img/bg3.png &
wait
