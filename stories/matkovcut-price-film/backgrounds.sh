#!/bin/bash
# Фоны из исходника: смаз движения + тёплая тёмная гамма. bash backgrounds.sh <исходник.mov>
G="colorchannelmixer=.40:.30:.20:0:.27:.30:.17:0:.22:.26:.17:0"
ffmpeg -v error -y -ss 12.3 -i "$1" -vf "tmix=frames=16,crop=700:1244:190:676,scale=1080:1920:flags=lanczos,$G,eq=gamma=.62:contrast=1.05" -frames:v 16 -update 1 img/bg1.png &
ffmpeg -v error -y -ss 16.2 -i "$1" -vf "tmix=frames=20,vflip,crop=788:1400:0:0,scale=1080:1920:flags=lanczos,gblur=sigma=2:sigmaV=7,$G,eq=gamma=.98:contrast=1.08,colorbalance=rs=.07:bs=-.06:rm=.05:bm=-.05" -frames:v 20 -update 1 img/bg2.png &
ffmpeg -v error -y -ss 20.0 -i "$1" -vf "tmix=frames=8,crop=578:1028:490:0,scale=1080:1920:flags=lanczos,gblur=sigma=5:sigmaV=1,$G,eq=gamma=.75:contrast=1.1" -frames:v 8 -update 1 img/bg3.png &
wait
