# Напряжённая подложка для «триллер»-вступления: низкий гул, удары сердца, которые учащаются,
# тонкий тревожный писк и нарастание к концу. Запуск: python3 -I thriller_drone.py <выход.wav> [секунды]
import sys, wave
import numpy as np
out = sys.argv[1]
dur = float(sys.argv[2]) if len(sys.argv) > 2 else 14
sr = 44100
t = np.arange(int(dur * sr)) / sr
rng = np.random.default_rng(3)
# гул: 55 Гц + расстроенная октава, медленное «дыхание»
lfo = 0.6 + 0.4 * np.sin(2 * np.pi * 0.18 * t)
drone = (np.sin(2 * np.pi * 55 * t) + 0.6 * np.sin(2 * np.pi * 110.7 * t) + 0.3 * np.sin(2 * np.pi * 82.6 * t)) * lfo
# тёмный шум (ветер)
noise = np.convolve(rng.standard_normal(len(t)), np.ones(200) / 200, 'same') * 6
# высокий тревожный тон, медленно поднимается
hi = 0.12 * np.sin(2 * np.pi * (880 + 40 * t / dur) * t) * np.clip(t / dur, 0, 1) ** 2
mix = 0.35 * drone + 0.25 * noise + hi
# удары сердца: «тук-тук», интервал сокращается с 1,1 до 0,7 с
k = 0.0
while k < dur - 0.3:
    for off, g in ((0, 1.0), (0.22, 0.6)):
        on = k + off
        i = int(on * sr)
        tt = np.arange(int(0.25 * sr)) / sr
        thump = np.sin(2 * np.pi * (42 + 40 * np.exp(-tt * 25)) * tt) * np.exp(-tt * 14) * g
        mix[i:i + len(tt)] += thump[: len(mix) - i] * 1.3
    k += 1.1 - 0.4 * (k / dur)
# общее нарастание и короткие края
env = np.clip(t / 1.2, 0, 1) * (0.55 + 0.45 * t / dur)
env *= np.clip((dur - t) / 0.15, 0, 1)
mix *= env
mix /= np.max(np.abs(mix)) * 1.15
st = np.stack([mix, np.roll(mix, int(sr * 0.012))], axis=1)
w = wave.open(out, 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(sr)
w.writeframes((st * 32767).astype(np.int16).tobytes()); w.close()
print('ok', out)
