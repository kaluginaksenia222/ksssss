"""Музыка v10: под речью только вступление песни (без голоса), припев вступает вместе с телефоном (40,65 с).
Такты вступления: 1–8, 1–6, 5–8, дальше припев. Стыки перед первой долей такта, 20 мс.
python3 scripts/music.py src-media/music-v10.m4a → public/bg-v10.m4a"""
import subprocess as sp, sys, numpy as np
SR, BAR, ONE = 48000, 17.935 / 8, 0.335
x = np.frombuffer(sp.run(["ffmpeg", "-v", "error", "-i", sys.argv[1], "-t", "60", "-ac", "2", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout, np.float32).reshape(-1, 2)
at = lambda bar: round((ONE + (bar - 1) * BAR - 0.02) * SR)  # чуть раньше доли: в начале файла тишина до 0,32 с
F = int(.02 * SR); r = np.linspace(0, 1, F)[:, None]
out = x[: at(9)].copy()
for a, b in ((at(1), at(7)), (at(5), at(9) + 12 * SR)):
    pre = max(a - F, 0); seg = x[pre:b].copy()
    out[-F:] = out[-F:] * np.cos(r * np.pi / 2) + seg[:F] * np.sin(r * np.pi / 2)
    out = np.concatenate([out, seg[F:]])
sp.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-", "-c:a", "aac", "-b:a", "256k", "public/bg-v10.m4a"], input=out.astype(np.float32).tobytes(), check=True)
