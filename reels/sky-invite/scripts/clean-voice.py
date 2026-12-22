"""Убирает из голоса звук вставленных кадров, который остался в исходнике: закрытый бассейн
(18,53–19,80 с) и кедровая бочка (22,75–23,68 с). Остальной голос не трогает.
Шумодав — DeepFilterNet (github.com/Rikorose/DeepFilterNet/releases, файл deep-filter-…-linux-musl).
python3 scripts/clean-voice.py <deep-filter> <временная папка> → public/voice-clean.m4a"""
import subprocess as sp, sys, numpy as np
df, tmp = sys.argv[1:]
SPANS = [(18.525, 19.802), (22.749, 23.687)]; SR = 48000
src = "src-media/source.mov"
def read(f, c): return np.frombuffer(sp.run(["ffmpeg", "-v", "error", "-i", f, "-vn", "-ac", str(c), "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout, np.float32).reshape(-1, c)
sp.run(["ffmpeg", "-v", "error", "-y", "-i", src, "-vn", "-ac", "1", "-ar", str(SR), f"{tmp}/mono.wav"], check=True)
sp.run([df, "-D", "-o", f"{tmp}/clean", f"{tmp}/mono.wav"], check=True)
x = read(src, 2).copy(); c = read(f"{tmp}/clean/mono.wav", 1)
t = np.arange(len(c)) / SR; g = np.zeros(len(c))
for a, b in SPANS: g = np.maximum(g, np.clip(np.minimum(t - a, b - t) / .006 + 1, 0, 1))
n = len(c); x[:n] = x[:n] * (1 - g[:, None]) + c * g[:, None]
sp.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-", "-af", "volume=3.9dB", "-c:a", "aac", "-b:a", "320k", "public/voice-clean.m4a"], input=x.astype(np.float32).tobytes(), check=True)
