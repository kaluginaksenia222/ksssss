# Склейка исходника: паузы и повторные дубли в конце вырезаны. Время — секунды исходника src_in/main.mov.
import subprocess, json, sys
SEG = [
    (0.00, 7.40),   # хук + «смотрите это видео до конца»
    (7.72, 16.80),  # «я дизайнер, SMM и маркетолог … лайфхаком»
    (17.00, 24.15), # настройки → имя → контент и покупки → регион США
    (24.50, 32.25), # сайт, подарочная карта, тот же регион
    (32.62, 41.68), # почта, СБП, код в письме, App Store, активировать код
    (44.76, 47.15), # «все, деньги теперь у вас появились на балансе» (чистый дубль)
    (57.25, 61.95), # «теперь подписки оплачиваются прямо с него. ChatGPT, CapCut, iCloud»
    (72.20, 75.30), # «сохраняйте видео … когда ваши подписки закончатся»
    (75.785, 76.95), # «ссылка на сайт в описании» (протяжное «а-а» перед ней вырезано)
]
json.dump(SEG, open('scripts/segments.json', 'w'))
n = len(SEG)
fc = []
for i, (a, b) in enumerate(SEG):
    d = b - a
    fc.append(f"[0:v]trim={a}:{b},setpts=PTS-STARTPTS,fps=30[v{i}]")
    fc.append(f"[0:a]atrim={a}:{b},asetpts=PTS-STARTPTS,afade=t=in:d=0.02,afade=t=out:st={d-0.03:.3f}:d=0.03[a{i}]")
fc.append(''.join(f"[v{i}]" for i in range(n)) + f"concat=n={n}:v=1:a=0,format=yuv420p[v]")
fc.append(''.join(f"[a{i}]" for i in range(n)) + f"concat=n={n}:v=0:a=1,aresample=48000[a]")
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', 'src_in/main.mov', '-filter_complex', ';'.join(fc),
                '-map', '[v]', '-c:v', 'libx264', '-crf', '6', '-preset', 'slow', 'public/source.mp4',
                '-map', '[a]', '-c:a', 'pcm_s16le', 'public/voice.wav'], check=True)
