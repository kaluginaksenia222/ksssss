# Чистые звуки, вторая версия (заказчик: прежние «стеклянные, электрические» — плохо).
# Никаких звенящих тонов: только короткие сухие щелчки и мягкий воздух.
#   wind2.wav   — приближение/отдаление: мягкий порыв воздуха
#   click2.wav  — выбор варианта: сухой мягкий «тук» кнопки
#   mouse2.wav  — появление текста: сухой щелчок мышки
#   reveal2.wav — появление анимации: мягкий воздушный подъём
# Запуск: python3 -I ui_sfx2.py <папка library/sfx>
import sys, wave
import numpy as np
from numpy.fft import rfft, irfft

SR = 48000
out = sys.argv[1]
rng = np.random.default_rng(11)

def save(name, x):
    x = x - x.mean()
    fade = min(len(x), int(SR * 0.004))
    x[-fade:] *= np.linspace(1, 0, fade)
    x = x / (np.abs(x).max() + 1e-9) * 0.89
    with wave.open(f"{out}/{name}", "w") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((np.stack([x, x], 1) * 32767).astype(np.int16).tobytes())

def band(x, lo, hi, soft=1.0):
    # фильтр в частотной области с плавными краями (без звона)
    X = rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    g = 1 / (1 + (lo / np.maximum(f, 1)) ** (2 * soft)) / (1 + (f / hi) ** (2 * soft))
    return irfft(X * g, len(x))

T = lambda d: np.arange(int(SR * d)) / SR

# воздух: розовый шум, полоса 250–3000 Гц, плавный горб громкости
d = 0.5; t = T(d)
pink = band(rng.normal(0, 1, len(t)), 250, 3000)
env = np.sin(np.pi * t / d) ** 3
save("wind2.wav", pink * env)

# щелчок мышки: короткий сухой импульс (нажатие) + тише (отпускание), полоса 1–6 кГц
d = 0.09; t = T(d)
def snap(at, amp, dec):
    n = rng.normal(0, 1, len(t)) * np.exp(-np.maximum(t - at, 0) * dec) * (t >= at)
    return amp * n
m = snap(0, 1, 1400) + snap(0.05, 0.4, 1800)
m = band(m, 1000, 6000, 1.5) + band(snap(0, 0.6, 900), 120, 700, 1.5)  # лёгкое «тело» корпуса
save("mouse2.wav", m)

# кнопка: мягкий глухой «тук» — шумовой импульс в полосе 300–1800 Гц
d = 0.08; t = T(d)
k = rng.normal(0, 1, len(t)) * np.exp(-t * 700)
save("click2.wav", band(k, 300, 1800, 1.5) + 0.3 * band(rng.normal(0, 1, len(t)) * np.exp(-t * 2500), 2000, 7000))

# мягкий подъём: шум, полоса плавно поднимается вверх, нарастает и гаснет
d = 0.8; t = T(d)
x = np.zeros(len(t)); seg = int(SR * 0.05)
noise = rng.normal(0, 1, len(t))
for i in range(0, len(t), seg):
    c = 500 + 3500 * (i / len(t))
    x[i:i + seg] = band(noise, c * 0.5, c * 2)[i:i + seg]
env = np.minimum(1, t / 0.45) ** 2 * np.exp(-np.maximum(t - 0.45, 0) * 9)
save("reveal2.wav", band(x * env, 200, 8000))
print("ok")
