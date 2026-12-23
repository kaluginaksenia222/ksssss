#!/bin/bash
# Три кадра из одного фото (координаты для 1126×2000). bash backgrounds.sh <фото>
P="scale=1126:2000:flags=lanczos"
T="scale=2160:3840:flags=lanczos,eq=saturation=.62:contrast=1.08"
W="colorbalance=rs=.05:gs=-.01:bs=-.02:rm=.06:gm=-.03:bm=-.03:rh=.02:gh=-.01:bh=-.02"
ffmpeg -v error -y -i "$1" -vf "$P,crop=700:1244:150:420,$T,eq=gamma=.70,$W" img/bg1.png &
ffmpeg -v error -y -i "$1" -vf "$P,crop=330:587:340:1016,$T,gblur=sigma=4:sigmaV=26,eq=gamma=.62,$W" img/bg2.png &
ffmpeg -v error -y -i "$1" -vf "$P,crop=900:1600:125:0,$T,eq=gamma=.62,$W" img/bg3.png &
wait
