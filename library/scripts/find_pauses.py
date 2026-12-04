# Ищет паузы (тишину) и кандидатов в «э-э/а-а» (ровный протяжный звук) — для вырезки.
# Запуск: python3 -I find_pauses.py <audio16k.wav> <до секунды> <выход.json>
import sys, json, wave
import numpy as np
wav, end, out = sys.argv[1], float(sys.argv[2]), sys.argv[3]
w = wave.open(wav); sr = w.getframerate()
a = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32)[: int(end * sr)]
hop, win = int(0.02 * sr), int(0.04 * sr)
N = (len(a) - win) // hop
db = np.zeros(N); f0 = np.zeros(N); flux = np.zeros(N); prev = None
for i in range(N):
    x = a[i * hop: i * hop + win] * np.hanning(win)
    db[i] = 20 * np.log10(np.sqrt((x ** 2).mean()) + 1)
    sp = np.abs(np.fft.rfft(x))[: win // 4]; sp = sp / (sp.sum() + 1e-9)
    flux[i] = 0 if prev is None else np.abs(sp - prev).sum(); prev = sp
    xc = x - x.mean(); c = np.correlate(xc, xc, 'full')[win - 1:]
    lo, hi = sr // 300, sr // 70; k = lo + np.argmax(c[lo:hi])
    f0[i] = sr / k if c[k] > 0.45 * c[0] else 0
floor = np.percentile(db, 10)
silent = db < floor + 9
voiced = (f0 > 0) & ~silent
def runs(mask, min_len):
    res, i = [], 0
    while i < len(mask):
        if mask[i]:
            j = i
            while j < len(mask) and mask[j]: j += 1
            if (j - i) * 0.02 >= min_len: res.append((round(i * 0.02, 2), round(j * 0.02, 2)))
            i = j
        else: i += 1
    return res
steady = np.zeros(N, bool)
for i in range(N - 10):
    seg = slice(i, i + 10)
    if voiced[seg].all() and flux[seg].mean() < 0.40 and np.std(f0[seg]) < 5:
        steady[seg] = True
res = {'floor': float(floor), 'silence': runs(silent, 0.18), 'filler': runs(steady, 0.26)}
json.dump(res, open(out, 'w'))
print('FILLERS', res['filler']); print('SILENCE', res['silence'])
