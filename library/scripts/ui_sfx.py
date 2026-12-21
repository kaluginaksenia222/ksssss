# Звуки по правилам заказчика (похожие на звуки CapCut из её примера; синтез, без чужих записей):
#   wind.wav   — приближение/отдаление: короткий порыв ветра (как «short wind noise»)
#   click.wav  — выбор варианта: щелчок маленькой кнопки (как «Click (small button sound)»)
#   reveal.wav — появление анимации: волшебный блеск (как «Magic reveal»)
#   mouse.wav  — появление текста: щелчок мышки (как «PC mouse»)
# Запуск: python3 -I ui_sfx.py <папка library/sfx>
import sys, wave
import numpy as np

SR = 48000
out = sys.argv[1]
rng = np.random.default_rng(3)

def save(name, x, stereo_noise=False):
    x = x / (np.abs(x).max() + 1e-9) * 0.89
    with wave.open(f"{out}/{name}", "w") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((np.stack([x, x], 1) * 32767).astype(np.int16).tobytes())

def lowpass(x, a):  # простой однополюсный фильтр, a — 0..1 по отсчётам
    y = np.zeros_like(x); acc = 0.0
    for i in range(len(x)):
        acc += a[i] * (x[i] - acc); y[i] = acc
    return y

t = lambda d: np.arange(int(SR * d)) / SR

# ветер: шум, фильтр открывается и закрывается, огибающая — горб
d = 0.55; tt = t(d)
env = np.sin(np.pi * np.clip(tt / d, 0, 1)) ** 2
cut = 0.02 + 0.25 * env
w = lowpass(rng.normal(0, 1, len(tt)), cut)
w = w - lowpass(w, np.full(len(tt), 0.01))  # убрать гул
save("wind.wav", w * env)

# щелчок кнопки: короткий щелчок + тональный «тук»
tt = t(0.08)
c = rng.normal(0, 1, len(tt)) * np.exp(-tt * 900) * 0.6 + np.sin(2 * np.pi * 1900 * tt) * np.exp(-tt * 120)
save("click.wav", c)

# мышка: два очень коротких щелчка (нажатие и отпускание)
tt = t(0.12)
def tick(f, dec):
    return (rng.normal(0, 1, len(tt)) * 0.5 + np.sin(2 * np.pi * f * tt)) * np.exp(-tt * dec)
m = tick(3200, 700)
off = int(SR * 0.045)
m2 = tick(2600, 900) * 0.45
m[off:] += m2[: len(m) - off]
save("mouse.wav", m)

# волшебный блеск: восходящие колокольчики + шелест
d = 1.6; tt = t(d); x = np.zeros(len(tt))
notes = [1046, 1318, 1568, 2093, 2637, 3136, 4186]
for k, f in enumerate(notes):
    at = int(SR * k * 0.06)
    tl = tt[: len(tt) - at]
    x[at:] += 0.6 * np.sin(2 * np.pi * f * tl) * np.exp(-tl * 3.2) * (1 - 0.06 * k)
sh = lowpass(rng.normal(0, 1, len(tt)), np.full(len(tt), 0.6))
sh = (sh - lowpass(sh, np.full(len(tt), 0.2))) * np.exp(-tt * 3) * np.minimum(1, tt / 0.15) * 0.35
save("reveal.wav", x + sh)
print("ok")
