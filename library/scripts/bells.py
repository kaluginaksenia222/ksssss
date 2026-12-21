# Новогодние звуки (синтез, без чужих записей):
#   bell.wav   — «дзинь»: колокольчик (неровные обертоны, долгое затухание)
#   jingle.wav — бубенцы: короткая встряска мелких колокольчиков
# Запуск: python3 -I bells.py <папка library/sfx>
import sys, wave
import numpy as np

SR = 48000
out = sys.argv[1]
rng = np.random.default_rng(7)

def save(name, x):
    x = x / (np.abs(x).max() + 1e-9) * 0.89
    st = np.stack([x, x], 1)
    with wave.open(f"{out}/{name}", "w") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((st * 32767).astype(np.int16).tobytes())

def chime(f0, dur, decay):
    t = np.arange(int(SR * dur)) / SR
    x = np.zeros_like(t)
    # обертоны колокольчика (неровные, как у металла)
    for ratio, amp, d in [(1, 1, 1), (2.76, 0.5, 1.6), (5.4, 0.28, 2.4), (8.9, 0.14, 3.5), (13.3, 0.07, 5)]:
        x += amp * np.sin(2 * np.pi * f0 * ratio * t + rng.uniform(0, 6)) * np.exp(-t * decay * d)
    attack = np.minimum(1, t / 0.002)
    return x * attack

# «дзинь»: два колокольчика с маленьким сдвигом
b = chime(1568, 2.2, 2.2)
b2 = chime(2093, 2.2, 2.6)
n = int(SR * 0.07)
b[n:] += 0.6 * b2[: len(b) - n]
save("bell.wav", b)

# бубенцы: 14 мелких ударов с разными частотами в течение 0.5 с, затухающий хвост
dur = 1.4
x = np.zeros(int(SR * dur))
for i in range(14):
    at = int(SR * (0.5 * (i / 14) ** 0.8 + rng.uniform(0, 0.02)))
    c = chime(rng.uniform(2600, 4200), 0.9, rng.uniform(5, 8)) * rng.uniform(0.4, 1)
    x[at: at + len(c)] += c[: len(x) - at]
# шорох внутри бубенцов
noise = rng.normal(0, 1, len(x)) * np.exp(-np.arange(len(x)) / SR * 6) * 0.08
x += np.convolve(noise, np.ones(4) / 4, "same")
save("jingle.wav", x)
print("ok")
